import { ApiTags } from '@nestjs/swagger';
import { Doc } from '../common/doc';
import { BookDetailDto, BookListDto, CopyDto } from '../common/responses';
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Public, Roles } from '../auth/auth.decorators';
import { AddCopyDto, BookQueryDto, CreateBookDto, UpdateBookDto, UpdateCopyDto } from './books.dto';
import { BooksService } from './books.service';

@ApiTags('Catálogo')
@Controller()
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Public()
  @Get('books')
  @Doc('Listar livros', { ok: BookListDto, errors: [400], description: 'Com q, filtra por trecho do título ou do autor.' })
  list(@Query() query: BookQueryDto) {
    return this.books.list(query);
  }

  @Public()
  @Get('books/:id')
  @Doc('Detalhar livro', { ok: BookDetailDto, errors: [400, 404], description: 'Inclui exemplares, quantos estão livres e o tamanho da fila.' })
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.books.detail(id);
  }

  @Roles('LIBRARIAN')
  @Post('books')
  @Doc('Cadastrar livro', { ok: BookDetailDto, status: 201, role: 'LIBRARIAN', errors: [400] })
  create(@Body() body: CreateBookDto) {
    return this.books.create(body);
  }

  @Roles('LIBRARIAN')
  @Patch('books/:id')
  @Doc('Atualizar livro', { ok: BookDetailDto, role: 'LIBRARIAN', errors: [400, 404] })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateBookDto) {
    return this.books.update(id, body);
  }

  @Roles('LIBRARIAN')
  @Post('books/:id/copies')
  @Doc('Adicionar exemplar', { ok: CopyDto, status: 201, role: 'LIBRARIAN', errors: [400, 404, 409], description: 'Se houver fila, o exemplar já nasce reservado para o primeiro.' })
  addCopy(@Param('id', ParseUUIDPipe) id: string, @Body() body: AddCopyDto) {
    return this.books.addCopy(id, body);
  }

  @Roles('LIBRARIAN')
  @Patch('copies/:id')
  @Doc('Retirar ou recuperar exemplar', { ok: CopyDto, role: 'LIBRARIAN', errors: [400, 404, 409] })
  updateCopy(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateCopyDto) {
    return this.books.updateCopy(id, body);
  }
}
