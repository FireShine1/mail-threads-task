import { DataTypes, QueryInterface } from 'sequelize';

export const up = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.createTable('messages', {
    external_id: { type: DataTypes.TEXT, primaryKey: true },
    in_reply_to: { type: DataTypes.TEXT, allowNull: true },
    references: { type: DataTypes.ARRAY(DataTypes.TEXT), allowNull: false, defaultValue: [] },
    subject: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    from_addr: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    to_addrs: { type: DataTypes.ARRAY(DataTypes.TEXT), allowNull: false, defaultValue: [] },
    sent_at: { type: DataTypes.DATE, allowNull: false },
    analyzed_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });

  // used by the analyzer queue: selecting unprocessed messages without a full table scan
  await qi.addIndex('messages', ['analyzed_at'], {
    name: 'messages_unanalyzed_idx',
    where: { analyzed_at: null },
  });
};

export const down = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.dropTable('messages');
};
