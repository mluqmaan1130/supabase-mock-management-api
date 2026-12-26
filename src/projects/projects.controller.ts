import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { ApiKeyGuard } from './api-key.guard.js';
import { ProjectsService } from './projects.service.js';
import { ZodPipe } from './zod.pipe.js';

const createSchema = z.object({ name: z.string().min(3).max(50) });
const listSchema = z.object({
  cursor: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(2),
});

@Controller({ path: 'projects', version: '1' })
@UseGuards(ApiKeyGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  create(@Req() req: any, @Body(new ZodPipe(createSchema)) body: z.infer<typeof createSchema>) {
    return this.projects.create(body.name, req.organizationId);
  }

  @Get()
  findAll(@Req() req: any, @Query(new ZodPipe(listSchema)) query: z.infer<typeof listSchema>) {
    return this.projects.findAll(req.organizationId, query.cursor, query.limit);
  }

  @Get(':id')
  findOne(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.projects.findOne(req.organizationId, id);
  }
}
