import asyncio
from app.core.database import get_db
from app.models.user import User, UserRole, Role
from sqlalchemy import select
from sqlalchemy.orm import selectinload

async def main():
    async for db in get_db():
        result = await db.execute(
            select(User).options(selectinload(User.user_roles).selectinload(UserRole.role))
        )
        users = result.scalars().all()
        for u in users:
            roles = [ur.role.name for ur in u.user_roles]
            print(f'{u.email} - {u.first_name} {u.last_name} - Roles: {roles}')

asyncio.run(main())