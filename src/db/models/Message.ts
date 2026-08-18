import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../sequelize';

interface MessageAttributes {
  externalId: string;
  inReplyTo: string | null;
  references: string[];
  subject: string;
  fromAddr: string;
  toAddrs: string[];
  sentAt: Date;
  analyzedAt: Date | null;
}

type MessageCreationAttributes = Optional<
  MessageAttributes,
  'inReplyTo' | 'references' | 'subject' | 'fromAddr' | 'toAddrs' | 'analyzedAt'
>;

export class Message
  extends Model<MessageAttributes, MessageCreationAttributes>
  implements MessageAttributes
{
  declare externalId: string;
  declare inReplyTo: string | null;
  declare references: string[];
  declare subject: string;
  declare fromAddr: string;
  declare toAddrs: string[];
  declare sentAt: Date;
  declare analyzedAt: Date | null;
}

Message.init(
  {
    externalId: { type: DataTypes.TEXT, primaryKey: true, field: 'external_id' },
    inReplyTo: { type: DataTypes.TEXT, allowNull: true, field: 'in_reply_to' },
    references: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: false,
      defaultValue: [],
      field: 'references',
    },
    subject: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    fromAddr: { type: DataTypes.TEXT, allowNull: false, defaultValue: '', field: 'from_addr' },
    toAddrs: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: false,
      defaultValue: [],
      field: 'to_addrs',
    },
    sentAt: { type: DataTypes.DATE, allowNull: false, field: 'sent_at' },
    analyzedAt: { type: DataTypes.DATE, allowNull: true, field: 'analyzed_at' },
  },
  {
    sequelize,
    modelName: 'Message',
    tableName: 'messages',
    timestamps: true,
    underscored: true,
  },
);
