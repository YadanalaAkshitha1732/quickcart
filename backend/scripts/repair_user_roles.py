#!/usr/bin/env python3
"""
Data repair script to migrate existing user_roles to single primary role per user.

This script:
1. Identifies users with 0 roles → assigns CUSTOMER role
2. Identifies users with multiple distinct roles → keeps first (by assigned_at), logs others
3. Identifies duplicate role assignments (same role, same store) → removes duplicates
4. Validates demo accounts have correct roles
"""

import asyncio
import sys
from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

# Add parent directory to path
sys.path.insert(0, "D:/SR University/Projects/QuickCart/backend")

from app.core.config import settings
from app.core.database import Base
from app.models.user import User, Role, UserRole, UserStatus, RoleName
from app.models.store import Store


async def repair_user_roles() -> None:
    """Main repair function."""
    engine = create_async_engine(settings.DATABASE_URL, echo=True)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        # Get all roles for reference
        roles_result = await session.execute(select(Role))
        roles = {r.name: r for r in roles_result.scalars().all()}

        # Get default store
        default_store_result = await session.execute(
            select(Store).where(Store.is_default == True)
        )
        default_store = default_store_result.scalars().first()

        print(f"Default store: {default_store.name if default_store else 'None'}")
        print(f"Available roles: {list(roles.keys())}")

        # Get all users with their current user_roles
        users_result = await session.execute(
            select(User).order_by(User.created_at)
        )
        users = users_result.scalars().all()

        print(f"\nFound {len(users)} users")

        # Track changes
        changes = {
            'assigned_customer': 0,
            'kept_first_role': 0,
            'removed_duplicates': 0,
            'updated_primary': 0,
            'demo_validated': 0,
        }

        # Demo account expected roles
        demo_expected = {
            'customer@quickcart.demo': RoleName.CUSTOMER,
            'testcustomer@quickcart.demo': RoleName.CUSTOMER,
            'security@quickcart.demo': RoleName.SECURITY,
            'sm@quickcart.demo': RoleName.STORE_MANAGER,
            'pm@quickcart.demo': RoleName.PRODUCT_MANAGER,
            'admin@quickcart.demo': RoleName.ADMIN,
        }

        for user in users:
            # Get user's current roles
            user_roles_result = await session.execute(
                select(UserRole)
                .where(UserRole.user_id == user.id)
                .order_by(UserRole.assigned_at)
            )
            user_roles = user_roles_result.scalars().all()

            print(f"\n--- User: {user.email} (id={user.id}) ---")
            print(f"  Current user_roles count: {len(user_roles)}")

            for ur in user_roles:
                role = roles.get(ur.role_id)
                store_name = "GLOBAL"
                if ur.store_id:
                    store_result = await session.execute(select(Store).where(Store.id == ur.store_id))
                    store = store_result.scalars().first()
                    store_name = store.name if store else str(ur.store_id)
                print(f"    Role: {role.name if role else ur.role_id}, Store: {store_name}, Assigned: {ur.assigned_at}")

            # Determine primary role
            primary_role = None
            primary_store_id = None

            if len(user_roles) == 0:
                # No roles - assign CUSTOMER
                primary_role = roles.get(RoleName.CUSTOMER)
                primary_store_id = default_store.id if default_store else None
                print(f"  -> No roles found, assigning CUSTOMER")
                changes['assigned_customer'] += 1
            else:
                # Use first role as primary
                first_ur = user_roles[0]
                primary_role = roles.get(first_ur.role_id)
                primary_store_id = first_ur.store_id
                print(f"  -> Using first role as primary: {primary_role.name if primary_role else 'UNKNOWN'}")
                changes['kept_first_role'] += 1

                # Check for duplicates (same role_id + store_id)
                seen = set()
                for ur in user_roles:
                    key = (ur.role_id, ur.store_id)
                    if key in seen:
                        print(f"    -> Removing duplicate: role_id={ur.role_id}, store_id={ur.store_id}")
                        await session.delete(ur)
                        changes['removed_duplicates'] += 1
                    else:
                        seen.add(key)

                # Log extra distinct roles (informational)
                distinct_roles = set((ur.role_id, ur.store_id) for ur in user_roles)
                if len(distinct_roles) > 1:
                    print(f"  -> User has {len(distinct_roles)} distinct role assignments, keeping first")

            # Validate demo accounts
            if user.email in demo_expected:
                expected_role = demo_expected[user.email]
                expected_role_obj = roles.get(expected_role)

                if primary_role and primary_role.name == expected_role:
                    print(f"  [OK] Demo account role matches: {expected_role}")
                    changes['demo_validated'] += 1
                else:
                    print(f"  [ERROR] Demo account role MISMATCH: expected {expected_role}, got {primary_role.name if primary_role else 'None'}")
                    print(f"  -> Fixing to {expected_role}")
                    primary_role = expected_role_obj
                    # For admin, store_id should be None (global)
                    if expected_role == RoleName.ADMIN:
                        primary_store_id = None
                    elif default_store:
                        primary_store_id = default_store.id

            # Update user's primary role fields
            if primary_role:
                user.role_id = primary_role.id
                user.store_id = primary_store_id
                print(f"  -> Set primary role_id={primary_role.id} ({primary_role.name}), store_id={primary_store_id}")
                changes['updated_primary'] += 1
            else:
                print(f"  ⚠ WARNING: Could not determine primary role for {user.email}")

        # Commit all changes
        await session.commit()
        print("\n=== REPAIR COMPLETE ===")
        print(f"Users assigned CUSTOMER: {changes['assigned_customer']}")
        print(f"Users kept first role: {changes['kept_first_role']}")
        print(f"Duplicate roles removed: {changes['removed_duplicates']}")
        print(f"Primary roles updated: {changes['updated_primary']}")
        print(f"Demo accounts validated: {changes['demo_validated']}")

        # Verify final state
        print("\n=== FINAL VERIFICATION ===")
        users_result = await session.execute(
            select(User).order_by(User.created_at)
        )
        users = users_result.scalars().all()

        for user in users:
            role_name = "NONE"
            store_name = "NONE"
            if user.role_id:
                role_result = await session.execute(select(Role).where(Role.id == user.role_id))
                role = role_result.scalars().first()
                role_name = role.name if role else str(user.role_id)
            if user.store_id:
                store_result = await session.execute(select(Store).where(Store.id == user.store_id))
                store = store_result.scalars().first()
                store_name = store.name if store else str(user.store_id)
            print(f"  {user.email}: role={role_name}, store={store_name}")

        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(repair_user_roles())