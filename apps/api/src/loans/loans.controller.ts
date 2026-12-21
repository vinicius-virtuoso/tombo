import { ApiBody, ApiTags } from '@nestjs/swagger';
import { Doc } from '../common/doc';
import { LoanListDto, MyLoanDto, PickupDto, ReturnedDto } from '../common/responses';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../auth/auth.decorators';
import { ListLoansDto, ReturnLoanDto } from './loans.dto';
import { LoansService } from './loans.service';

@ApiTags('Empréstimos')
@Controller()
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  @Roles('LIBRARIAN')
  @Post('reservations/:id/pickup')
  @Doc('Confirmar retirada', { ok: PickupDto, status: 201, role: 'LIBRARIAN', errors: [404, 409], description: 'Prazo de 3 dias; se cair no fim de semana, vai para segunda.' })
  pickup(@Param('id', ParseUUIDPipe) id: string) {
    return this.loans.pickup(id);
  }

  @Roles('LIBRARIAN')
  @HttpCode(200)
  @Post('loans/:id/return')
  @Doc('Confirmar devolução', { ok: ReturnedDto, role: 'LIBRARIAN', errors: [400, 404, 409], description: 'Passa o exemplar ao próximo da fila.' })
  @ApiBody({ type: ReturnLoanDto, required: false })
  giveBack(@Param('id', ParseUUIDPipe) id: string, @Body() body: ReturnLoanDto) {
    return this.loans.giveBack(id, body.condition);
  }

  @Roles('STUDENT')
  @Get('me/loans')
  @Doc('Meus empréstimos', { ok: [MyLoanDto], role: 'STUDENT' })
  mine(@CurrentUser() user: AuthUser) {
    return this.loans.mine(user.id);
  }

  @Roles('LIBRARIAN')
  @Get('loans')
  @Doc('Listar empréstimos', { ok: LoanListDto, role: 'LIBRARIAN', errors: [400] })
  list(@Query() query: ListLoansDto) {
    return this.loans.list(query);
  }
}
