import type { components } from './api-types';

type S = components['schemas'];
export type User = S['UserDto'];
export type BookList = S['BookListDto'];
export type Book = S['BookDetailDto'];
export type MyReservation = S['MyReservationDto'];
export type ReadyList = S['ReadyListDto'];
export type MyLoan = S['MyLoanDto'];
export type LoanList = S['LoanListDto'];
export type Role = User['role'];
