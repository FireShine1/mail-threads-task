import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../sequelize';

interface IngestStateAttributes {
  id: number;
  nextCursor: string | null;
  completed: boolean;
}

type IngestStateCreationAttributes = Optional<IngestStateAttributes, 'nextCursor' | 'completed'>;

export class IngestState
  extends Model<IngestStateAttributes, IngestStateCreationAttributes>
  implements IngestStateAttributes
{
  declare id: number;
  declare nextCursor: string | null;
  declare completed: boolean;
}

IngestState.init(
  {
    id: { type: DataTypes.SMALLINT, primaryKey: true },
    nextCursor: { type: DataTypes.TEXT, allowNull: true, field: 'next_cursor' },
    completed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    sequelize,
    modelName: 'IngestState',
    tableName: 'ingest_state',
    timestamps: true,
    underscored: true,
  },
);
