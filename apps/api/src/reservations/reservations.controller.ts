import { ApiTags } from '@nestjs/swagger';
import { Doc } from '../common/doc';
import { MyReservationDto, ReadyListDto, ReservationCreatedDto } from '../common/responses';
import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../auth/auth.decorators';
import { PageDto } from '../books/books.dto';
import { ReservationsService } from './reservations.service';

@ApiTags('Reservas')
@Controller()
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Roles('STUDENT')
  @Post('books/:id/reservations')
  @Doc('Pedir um livro', { ok: ReservationCreatedDto, status: 201, role: 'STUDENT', errors: [404, 409], description: 'Com exemplar livre a reserva nasce pronta por 48 horas; sem exemplar, entra na fila.' })
  request(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) bookId: string) {
    return this.reservations.request(user.id, bookId);
  }

  @Roles('STUDENT')
  @Get('me/reservations')
  @Doc('Minhas reservas', { ok: [MyReservationDto], role: 'STUDENT' })
  mine(@CurrentUser() user: AuthUser) {
    return this.reservations.mine(user.id);
  }

  @Roles('STUDENT')
  @HttpCode(204)
  @Delete('reservations/:id')
  @Doc('Cancelar reserva', { status: 204, role: 'STUDENT', errors: [404, 409] })
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reservations.cancel(user.id, id);
  }

  @Roles('LIBRARIAN')
  @Get('reservations')
  @Doc('Reservas prontas para retirada', { ok: ReadyListDto, role: 'LIBRARIAN' })
  ready(@Query() page: PageDto) {
    return this.reservations.ready(page);
  }
}
