import { DataTypes, QueryInterface } from 'sequelize';

export const up = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.createTable('pending_refs', {
    from_id: { type: DataTypes.TEXT, allowNull: false },
    to_id: { type: DataTypes.TEXT, allowNull: false },
  });

  await qi.addConstraint('pending_refs', {
    type: 'primary key',
    fields: ['from_id', 'to_id'],
    name: 'pending_refs_pkey',
  });

  // used to resolve refs once the message they point at finally shows up
  await qi.addIndex('pending_refs', ['to_id'], { name: 'pending_refs_to_id_idx' });
};

export const down = async ({ context: qi }: { context: QueryInterface }): Promise<void> => {
  await qi.dropTable('pending_refs');
};
