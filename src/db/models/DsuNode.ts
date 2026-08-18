import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../sequelize';

interface DsuNodeAttributes {
  id: string;
  parent: string;
  rank: number;
}

type DsuNodeCreationAttributes = Optional<DsuNodeAttributes, 'rank'>;

export class DsuNode
  extends Model<DsuNodeAttributes, DsuNodeCreationAttributes>
  implements DsuNodeAttributes
{
  declare id: string;
  declare parent: string;
  declare rank: number;
}

DsuNode.init(
  {
    id: { type: DataTypes.TEXT, primaryKey: true },
    parent: { type: DataTypes.TEXT, allowNull: false },
    rank: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  {
    sequelize,
    modelName: 'DsuNode',
    tableName: 'dsu_nodes',
    timestamps: false,
  },
);
