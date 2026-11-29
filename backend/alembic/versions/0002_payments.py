"""payment columns on bookings

Revision ID: 0002
Revises: 0001
"""
from alembic import op
import sqlalchemy as sa

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('bookings', sa.Column('payment_status', sa.String(length=20), nullable=False, server_default='unpaid'))
    op.add_column('bookings', sa.Column('payment_ref', sa.String(length=60), nullable=True))
    op.add_column('bookings', sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('bookings', sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True))
    # Bookings that existed before payments were added count as paid (cancelled ones stay unpaid).
    op.execute("UPDATE bookings SET payment_status = 'paid', paid_at = created_at "
               "WHERE status IN ('confirmed', 'checked_in')")


def downgrade() -> None:
    op.drop_column('bookings', 'expires_at')
    op.drop_column('bookings', 'paid_at')
    op.drop_column('bookings', 'payment_ref')
    op.drop_column('bookings', 'payment_status')
