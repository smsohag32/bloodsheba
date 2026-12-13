import type { Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type { SendMessageInput } from './chat.schema.js';
import type { ChatService } from './chat.service.js';

export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const responseId = Number(req.params.responseId);
    const result = await this.chatService.listMessages(responseId, req.auth!.userId);
    sendOk(res, result);
  };

  send = async (req: Request, res: Response): Promise<void> => {
    const responseId = Number(req.params.responseId);
    const message = await this.chatService.sendMessage(
      responseId,
      req.auth!.userId,
      req.body as SendMessageInput,
    );
    sendCreated(res, { message });
  };
}
