"""Audit log routes."""

from typing import Optional, List
from uuid import UUID
from datetime import datetime
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.deps import require_admin
from app.models.audit_log import AuditLog
from app.models.user import User
from app.models.store import Store
from app.schemas.audit import AuditLogResponse, AuditLogQuery
from app.schemas.common import PaginatedResponse, PaginationParams

router = APIRouter()


@router.get("", response_model=PaginatedResponse[AuditLogResponse])
async def list_audit_logs(
    query_params: AuditLogQuery = Depends(),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List audit logs with filters (admin only)."""
    query = select(AuditLog)

    if query_params.actor_id:
        query = query.where(AuditLog.actor_id == query_params.actor_id)
    if query_params.actor_type:
        query = query.where(AuditLog.actor_type == query_params.actor_type)
    if query_params.action:
        query = query.where(AuditLog.action.ilike(f"%{query_params.action}%"))
    if query_params.entity_type:
        query = query.where(AuditLog.entity_type == query_params.entity_type)
    if query_params.entity_id:
        query = query.where(AuditLog.entity_id == query_params.entity_id)
    if query_params.store_id:
        query = query.where(AuditLog.store_id == query_params.store_id)
    if query_params.outcome:
        query = query.where(AuditLog.outcome == query_params.outcome)
    if query_params.date_from:
        query = query.where(AuditLog.created_at >= query_params.date_from)
    if query_params.date_to:
        query = query.where(AuditLog.created_at <= query_params.date_to)
    if query_params.correlation_id:
        query = query.where(AuditLog.correlation_id == query_params.correlation_id)

    # Sort
    sort_column = getattr(AuditLog, query_params.sort_by, AuditLog.created_at)
    if query_params.sort_order == "desc":
        query = query.order_by(sort_column.desc())
    else:
        query = query.order_by(sort_column.asc())

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    offset = (query_params.page - 1) * query_params.page_size
    query = query.offset(offset).limit(query_params.page_size)
    result = await db.execute(query)
    logs = result.scalars().all()

    # Enrich with names
    items = []
    for log in logs:
        actor_name = None
        store_name = None
        if log.actor_id:
            actor = await db.get(User, log.actor_id)
            if actor:
                actor_name = f"{actor.first_name} {actor.last_name}"
        if log.store_id:
            store = await db.get(Store, log.store_id)
            if store:
                store_name = store.name

        items.append(AuditLogResponse(
            id=log.id,
            actor_id=log.actor_id,
            actor_type=log.actor_type,
            actor_identifier=log.actor_identifier,
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            store_id=log.store_id,
            store_name=store_name,
            outcome=log.outcome,
            reason=log.reason,
            correlation_id=log.correlation_id,
            metadata=log.audit_metadata,
            ip_address=log.ip_address,
            created_at=log.created_at,
        ))

    return PaginatedResponse(
        items=items,
        total=total,
        page=query_params.page,
        page_size=query_params.page_size,
        total_pages=(total + query_params.page_size - 1) // query_params.page_size,
        has_next=query_params.page * query_params.page_size < total,
        has_prev=query_params.page > 1,
    )


@router.get("/stats")
async def get_audit_stats(
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get audit log statistics."""
    query = select(AuditLog)

    if date_from:
        query = query.where(AuditLog.created_at >= date_from)
    if date_to:
        query = query.where(AuditLog.created_at <= date_to)

    # Total count
    total = await db.scalar(select(func.count()).select_from(query.subquery()))

    # By outcome
    result = await db.execute(
        select(AuditLog.outcome, func.count())
        .where(AuditLog.created_at >= (date_from or datetime.min))
        .group_by(AuditLog.outcome)
    )
    by_outcome = dict(result.all())

    # By action (top 10)
    result = await db.execute(
        select(AuditLog.action, func.count())
        .group_by(AuditLog.action)
        .order_by(func.count().desc())
        .limit(10)
    )
    by_action = dict(result.all())

    # By actor type
    result = await db.execute(
        select(AuditLog.actor_type, func.count())
        .group_by(AuditLog.actor_type)
    )
    by_actor_type = dict(result.all())

    return {
        "total": total,
        "by_outcome": by_outcome,
        "by_action": by_action,
        "by_actor_type": by_actor_type,
    }