"""K5 churn endpoints under /api/v1/churn. Inference only: nothing is written to the database."""

from collections.abc import Generator
from typing import Annotated

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.db.session import get_db
from backend.demo_data import DEMO_XGBOOST_CUSTOMER
from backend.schemas import churn as s
from backend.schemas.v1 import ErrorEnvelope
from backend.services.churn_model import churn_model
from backend.services.churn_watchlist import watchlist_payload
from backend.services.versioned_models import failure

ERRORS = {n: {"model": ErrorEnvelope} for n in (422, 503)}
router = APIRouter(prefix="/api/v1/churn", tags=["API v1 — churn"], responses=ERRORS)
EXAMPLE_CUSTOMER = {name: DEMO_XGBOOST_CUSTOMER.get(name) for name in s.ChurnCustomer.model_fields}
PREDICT_EXAMPLES = {
    "basic": {"summary": "One snapshot, probability and risk level", "value": {"customer": EXAMPLE_CUSTOMER}},
    "explain": {"summary": "With per-feature SHAP factors", "value": {"customer": EXAMPLE_CUSTOMER, "explain": True}},
}


def get_watchlist_db(request: Request) -> Generator[Session, None, None]:
    """Require the churn model before opening a read-only database session."""
    churn_model.require()
    try:
        gen = get_db(request)
        db = next(gen)
    except RuntimeError:
        failure(503, "DATABASE_UNAVAILABLE", "Database operation is unavailable")
    try:
        yield db
    except SQLAlchemyError as exc:
        code = getattr(exc.orig, "sqlstate", None)
        timeout = code == "57014"
        raise HTTPException(
            503,
            detail={
                "code": "CHURN_WATCHLIST_TIMEOUT" if timeout else "DATABASE_UNAVAILABLE",
                "message": "Churn watchlist query timed out" if timeout else "Database operation is unavailable",
            },
            headers={"Retry-After": "1"} if timeout else None,
        ) from None
    finally:
        gen.close()


@router.get("/model", response_model=s.ChurnModelInfo)
def churn_model_info():
    """Pinned churn model: version, features, thresholds, one-shot holdout metrics and limitations."""
    return churn_model.info()


@router.get("/watchlist", response_model=s.ChurnWatchlistResponse)
def churn_watchlist(db: Annotated[Session, Depends(get_watchlist_db)]):
    """Latest snapshot churn risk for up to 500 newest active customers in one read-only call."""
    return watchlist_payload(db)


@router.post("/predict", response_model=s.ChurnPrediction | s.ExplainedChurnPrediction)
def churn_predict(payload: Annotated[s.ChurnPredictRequest, Body(openapi_examples=PREDICT_EXAMPLES)]):
    """Churn probability of the current snapshot, not the time until a customer leaves."""
    return churn_model.predict(payload.customer.model_dump(), explain=payload.explain)


@router.post("/predict/batch", response_model=s.ChurnBatchResponse)
def churn_predict_batch(payload: s.ChurnBatchRequest):
    """Up to 100 snapshots in one call; no explanation, no persistence."""
    results = churn_model.predict_batch([customer.model_dump() for customer in payload.customers])
    return {"total": len(results), "results": results}
