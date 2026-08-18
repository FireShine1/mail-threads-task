import { DataTypes, QueryInterface } from 'sequelize';

export const up = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.createTable('ingest_state', {
    id: { type: DataTypes.SMALLINT, primaryKey: true },
    next_cursor: { type: DataTypes.TEXT, allowNull: true },
    completed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });
};

export const down = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.dropTable('ingest_state');
};
