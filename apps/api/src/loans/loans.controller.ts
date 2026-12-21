import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../auth/auth.decorators';
import { ListLoansDto, ReturnLoanDto } from './loans.dto';
import { LoansService } from './loans.service';

@Controller()
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  @Roles('LIBRARIAN')
  @Post('reservations/:id/pickup')
  pickup(@Param('id', ParseUUIDPipe) id: string) {
    return this.loans.pickup(id);
  }

  @Roles('LIBRARIAN')
  @HttpCode(200)
  @Post('loans/:id/return')
  giveBack(@Param('id', ParseUUIDPipe) id: string, @Body() body: ReturnLoanDto) {
    return this.loans.giveBack(id, body.condition);
  }

  @Roles('STUDENT')
  @Get('me/loans')
  mine(@CurrentUser() user: AuthUser) {
    return this.loans.mine(user.id);
  }

  @Roles('LIBRARIAN')
  @Get('loans')
  list(@Query() query: ListLoansDto) {
    return this.loans.list(query);
  }
}
