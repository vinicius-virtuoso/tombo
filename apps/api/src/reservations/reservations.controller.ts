import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../auth/auth.decorators';
import { PageDto } from '../books/books.dto';
import { ReservationsService } from './reservations.service';

@Controller()
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Roles('STUDENT')
  @Post('books/:id/reservations')
  request(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) bookId: string) {
    return this.reservations.request(user.id, bookId);
  }

  @Roles('STUDENT')
  @Get('me/reservations')
  mine(@CurrentUser() user: AuthUser) {
    return this.reservations.mine(user.id);
  }

  @Roles('STUDENT')
  @HttpCode(204)
  @Delete('reservations/:id')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reservations.cancel(user.id, id);
  }

  @Roles('LIBRARIAN')
  @Get('reservations')
  ready(@Query() page: PageDto) {
    return this.reservations.ready(page);
  }
}
