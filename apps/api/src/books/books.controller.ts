import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Public, Roles } from '../auth/auth.decorators';
import { AddCopyDto, CreateBookDto, PageDto, UpdateBookDto, UpdateCopyDto } from './books.dto';
import { BooksService } from './books.service';

@Controller()
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Public()
  @Get('books')
  list(@Query() page: PageDto) {
    return this.books.list(page);
  }

  @Public()
  @Get('books/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.books.detail(id);
  }

  @Roles('LIBRARIAN')
  @Post('books')
  create(@Body() body: CreateBookDto) {
    return this.books.create(body);
  }

  @Roles('LIBRARIAN')
  @Patch('books/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateBookDto) {
    return this.books.update(id, body);
  }

  @Roles('LIBRARIAN')
  @Post('books/:id/copies')
  addCopy(@Param('id', ParseUUIDPipe) id: string, @Body() body: AddCopyDto) {
    return this.books.addCopy(id, body);
  }

  @Roles('LIBRARIAN')
  @Patch('copies/:id')
  updateCopy(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateCopyDto) {
    return this.books.updateCopy(id, body);
  }
}
