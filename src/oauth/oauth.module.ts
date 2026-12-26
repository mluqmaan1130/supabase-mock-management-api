import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { OauthController } from './oauth.controller.js';

@Module({ imports: [DatabaseModule], controllers: [OauthController] })
export class OauthModule {}
