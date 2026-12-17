"""Dashboard analytics queries (user and admin views)."""
from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import func

from app import Analysis, Feedback, User, db


def _week_start(offset_weeks: int) -> datetime:
    now = datetime.now()
    start = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    return start - timedelta(weeks=offset_weeks)


def _weekly_series(query_builder, weeks: int = 8):
    series = []
    for i in range(weeks - 1, -1, -1):
        start = _week_start(i)
        end = start + timedelta(weeks=1)
        count = query_builder(start, end)
        label = start.strftime("%d %b")
        series.append({"label": label, "value": int(count)})
    return series


def user_stats(user_id: int) -> dict:
    total = Analysis.query.filter_by(user_id=user_id).count()
    uncertain = Analysis.query.filter(Analysis.user_id == user_id, Analysis.is_uncertain.is_(True)).count()
    avg_conf = db.session.query(func.avg(Analysis.confidence)).filter(Analysis.user_id == user_id).scalar()
    last = Analysis.query.filter_by(user_id=user_id).order_by(Analysis.created_at.desc()).first()

    class_rows = (
        db.session.query(Analysis.predicted_class, func.count(Analysis.id))
        .filter(Analysis.user_id == user_id)
        .group_by(Analysis.predicted_class)
        .all()
    )
    distribution = [{"label": label, "value": int(count)} for label, count in class_rows]

    weekly = _weekly_series(
        lambda s, e: Analysis.query.filter(
            Analysis.user_id == user_id,
            Analysis.created_at >= s,
            Analysis.created_at < e,
        ).count()
    )

    recent_rows = (
        Analysis.query.filter_by(user_id=user_id)
        .order_by(Analysis.created_at.desc())
        .limit(5)
        .all()
    )
    recent = [
        {
            "id": r.id,
            "predicted_class": r.predicted_class,
            "confidence": round(r.confidence, 4),
            "is_uncertain": bool(r.is_uncertain),
            "created_at": r.created_at.strftime("%d %b %Y, %H:%M") if r.created_at else None,
        }
        for r in recent_rows
    ]

    return {
        "total_analyses": total,
        "uncertain_analyses": uncertain,
        "average_confidence": round(float(avg_conf or 0.0), 4),
        "last_analysis": {
            "id": last.id,
            "predicted_class": last.predicted_class,
            "confidence": round(last.confidence, 4),
            "created_at": last.created_at.strftime("%d %b %Y, %H:%M") if last.created_at else None,
        } if last else None,
        "weekly": weekly,
        "distribution": distribution,
        "recent": recent,
    }


def admin_stats() -> dict:
    users_total = User.query.count()
    analyses_total = Analysis.query.count()
    uncertain_total = Analysis.query.filter(Analysis.is_uncertain.is_(True)).count()
    feedback_total = Feedback.query.count()
    avg_rating = db.session.query(func.avg(Feedback.rating)).scalar()
    avg_conf = db.session.query(func.avg(Analysis.confidence)).scalar()

    class_rows = (
        db.session.query(Analysis.predicted_class, func.count(Analysis.id))
        .group_by(Analysis.predicted_class)
        .all()
    )
    distribution = [{"label": label, "value": int(count)} for label, count in class_rows]

    user_weekly = _weekly_series(
        lambda s, e: User.query.filter(User.created_at >= s, User.created_at < e).count()
    )
    analysis_weekly = _weekly_series(
        lambda s, e: Analysis.query.filter(Analysis.created_at >= s, Analysis.created_at < e).count()
    )

    return {
        "users_total": users_total,
        "analyses_total": analyses_total,
        "uncertain_total": uncertain_total,
        "feedback_total": feedback_total,
        "average_rating": round(float(avg_rating or 0.0), 2),
        "average_confidence": round(float(avg_conf or 0.0), 4),
        "user_weekly": user_weekly,
        "analysis_weekly": analysis_weekly,
        "distribution": distribution,
    }
