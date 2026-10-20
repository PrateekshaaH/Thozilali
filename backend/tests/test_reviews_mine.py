"""Tests for GET /reviews/mine — provider-only ratings across all profiles."""
import os
import sys
import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4
from datetime import datetime, timezone
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from fastapi.testclient import TestClient
from main import app
from database import get_db
from auth import create_access_token


class TestMyReviewsEndpoint(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.provider_id = uuid4()
        self.customer_id = uuid4()
        self.other_provider_id = uuid4()
        self.provider_token = create_access_token(
            {"user_id": str(self.provider_id), "user_type": "provider"}
        )
        self.customer_token = create_access_token(
            {"user_id": str(self.customer_id), "user_type": "customer"}
        )

    def tearDown(self):
        app.dependency_overrides.pop(get_db, None)

    def _mock_db_with_reviews(self, rows, avg_value):
        """
        rows: list of MagicMock-like row objects with review fields.
        avg_value: float or None for func.avg scalar.
        """
        mock_db = MagicMock()

        # Chain for list query: query(...).join().join().outerjoin().filter()
        list_q = MagicMock()
        list_q.count.return_value = len(rows)
        list_q.order_by.return_value.offset.return_value.limit.return_value.all.return_value = rows

        # Chain for avg: query(func.avg).filter().scalar()
        avg_q = MagicMock()
        avg_q.filter.return_value.scalar.return_value = avg_value

        # First query() call builds the list query; second builds the avg query.
        # join/outerjoin/filter return the same list_q so chaining works.
        list_q.join.return_value = list_q
        list_q.outerjoin.return_value = list_q
        list_q.filter.return_value = list_q

        mock_db.query.side_effect = [list_q, avg_q]
        app.dependency_overrides[get_db] = lambda: mock_db
        return mock_db

    def test_unauthenticated_rejected(self):
        resp = self.client.get("/reviews/mine")
        self.assertIn(resp.status_code, (401, 403))

    def test_customer_rejected(self):
        mock_db = MagicMock()
        app.dependency_overrides[get_db] = lambda: mock_db
        resp = self.client.get(
            "/reviews/mine",
            headers={"Authorization": f"Bearer {self.customer_token}"},
        )
        self.assertEqual(resp.status_code, 403)
        self.assertIn("provider", resp.json()["detail"].lower())

    def test_zero_reviews(self):
        self._mock_db_with_reviews([], None)
        resp = self.client.get(
            "/reviews/mine",
            headers={"Authorization": f"Bearer {self.provider_token}"},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["total"], 0)
        self.assertEqual(body["average_rating"], 0.0)
        self.assertEqual(body["reviews"], [])

    def test_returns_only_caller_reviews_with_correct_average(self):
        review_id = uuid4()
        row = MagicMock()
        row.review_id = review_id
        row.rating_stars = 4
        row.comment_text = "Great work"
        row.created_at = datetime(2026, 1, 15, tzinfo=timezone.utc)
        row.reviewer_full_name = "Anitha Senthilkumar"
        row.service_title = "Home Plumbing"

        self._mock_db_with_reviews([row], 4.0)

        resp = self.client.get(
            "/reviews/mine",
            headers={"Authorization": f"Bearer {self.provider_token}"},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["total"], 1)
        self.assertEqual(body["average_rating"], 4.0)
        self.assertEqual(len(body["reviews"]), 1)

        item = body["reviews"][0]
        self.assertEqual(item["review_id"], str(review_id))
        self.assertEqual(item["rating_stars"], 4)
        self.assertEqual(item["comment_text"], "Great work")
        self.assertEqual(item["reviewer_first_name"], "Anitha")  # first name only
        self.assertEqual(item["service_title"], "Home Plumbing")
        # No contact-exposing fields
        self.assertNotIn("reviewer_id", item)
        self.assertNotIn("phone", str(item).lower())
        self.assertNotIn("email", str(item).lower())

    def test_average_rounded_to_one_decimal(self):
        rows = []
        for stars in (5, 4, 4):
            row = MagicMock()
            row.review_id = uuid4()
            row.rating_stars = stars
            row.comment_text = None
            row.created_at = datetime.now(timezone.utc)
            row.reviewer_full_name = "Karthik Subramanian"
            row.service_title = "AC Repair"
            rows.append(row)

        # 13/3 = 4.333... -> 4.3
        self._mock_db_with_reviews(rows, 13 / 3)

        resp = self.client.get(
            "/reviews/mine",
            headers={"Authorization": f"Bearer {self.provider_token}"},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["total"], 3)
        self.assertEqual(body["average_rating"], 4.3)
        for item in body["reviews"]:
            self.assertEqual(item["reviewer_first_name"], "Karthik")


if __name__ == "__main__":
    unittest.main()
