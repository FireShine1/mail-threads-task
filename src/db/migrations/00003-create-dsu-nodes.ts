import { DataTypes, QueryInterface } from 'sequelize';

export const up = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.createTable('dsu_nodes', {
    id: { type: DataTypes.TEXT, primaryKey: true },
    parent: { type: DataTypes.TEXT, allowNull: false },
    rank: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  });

  await qi.addIndex('dsu_nodes', ['parent'], { name: 'dsu_nodes_parent_idx' });
};

export const down = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.dropTable('dsu_nodes');
};
