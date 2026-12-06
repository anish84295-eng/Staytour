"""small key/value table for the demo-date refresh

Revision ID: 0007
Revises: 0006
"""
from alembic import op
import sqlalchemy as sa

revision = '0007'
down_revision = '0006'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'app_meta',
        sa.Column('key', sa.String(40), primary_key=True),
        sa.Column('value', sa.String(100), nullable=False),
    )


def downgrade() -> None:
    op.drop_table('app_meta')
