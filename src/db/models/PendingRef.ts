import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../sequelize';

interface PendingRefAttributes {
  fromId: string;
  toId: string;
}

/**
 * A link from a message to another message that hasn't arrived yet (and may never arrive).
 * Kept separate from dsu_nodes so an id with no backing message never becomes a merge hub:
 * it only turns into a real union once a message with that external_id actually shows up.
 */
export class PendingRef extends Model<PendingRefAttributes> implements PendingRefAttributes {
  declare fromId: string;
  declare toId: string;
}

PendingRef.init(
  {
    fromId: { type: DataTypes.TEXT, allowNull: false, primaryKey: true, field: 'from_id' },
    toId: { type: DataTypes.TEXT, allowNull: false, primaryKey: true, field: 'to_id' },
  },
  {
    sequelize,
    modelName: 'PendingRef',
    tableName: 'pending_refs',
    timestamps: false,
  },
);
