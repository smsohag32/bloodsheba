import { z } from 'zod';
import { CHAT_MESSAGE_MAX_LENGTH } from './chat-message.model.js';

export const QUICK_ACTIONS = [
  'on_my_way',
  'arrived_at_hospital',
  'need_directions',
  'running_late',
  'ready_to_donate',
] as const;

export type QuickAction = (typeof QUICK_ACTIONS)[number];

export const QUICK_ACTION_LABELS: Record<QuickAction, string> = {
  on_my_way: 'I am on my way to the hospital.',
  arrived_at_hospital: 'I have arrived at the hospital.',
  need_directions: 'Could you please share the exact ward or gate?',
  running_late: 'I am delayed by a few minutes, still on the way.',
  ready_to_donate: 'I am ready for screening and donation.',
};

export const chatRoomParamsSchema = z.object({
  responseId: z.coerce.number().int().positive(),
});

export const sendMessageSchema = z
  .object({
    type: z.enum(['text', 'quick_action']).default('text'),
    body: z.string().trim().min(1).max(CHAT_MESSAGE_MAX_LENGTH).optional(),
    quickAction: z.enum(QUICK_ACTIONS).optional(),
  })
  .refine(
    (data) =>
      (data.type === 'text' && Boolean(data.body)) ||
      (data.type === 'quick_action' && Boolean(data.quickAction)),
    {
      message: 'Provide message body for text messages or quickAction for quick action messages',
    },
  );

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
