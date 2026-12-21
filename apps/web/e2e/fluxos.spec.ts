import { Browser, expect, Page, test } from '@playwright/test';

const TITLE = 'Quarto de Despejo';

async function enter(browser: Browser, button: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/entrar');
  await page.getByRole('button', { name: button }).click();
  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible();
  return page;
}

const card = (page: Page, text: string) => page.locator('.note', { hasText: text });
const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

test('do cadastro do livro até a vez do segundo aluno', async ({ browser, request }) => {
  // alguém já rodou a disputa da landing: o visitante não pode ver rastro dela
  const run = await (await request.post('http://localhost:3334/demo/runs')).json();
  for (const token of run.tokens) {
    await request.post(`http://localhost:3334/books/${run.bookId}/reservations`, {
      headers: { authorization: `Bearer ${token}` },
    });
  }

  const librarian = await enter(browser, 'Entrar como bibliotecária');
  await librarian.goto('/biblioteca/acervo');
  await librarian.getByText('Cadastrar livro').click();
  await librarian.getByLabel('Título', { exact: true }).fill(TITLE);
  await librarian.getByLabel('Autor', { exact: true }).fill('Carolina Maria de Jesus');
  await librarian.getByRole('button', { name: 'Cadastrar', exact: true }).click();
  await expect(librarian.getByText('Livro salvo.')).toBeFocused();
  await expect(librarian).toHaveURL(/\/acervo$/);
  await librarian.getByRole('link', { name: TITLE }).click();
  await librarian.getByLabel('Número de tombo').fill('E2E-1');
  await librarian.getByRole('button', { name: 'Adicionar exemplar' }).click();
  await expect(librarian.getByText('Exemplar atualizado.')).toBeVisible();

  const synopsis = librarian.getByLabel('Sinopse (opcional)');
  for (const value of ['Diário de uma catadora.', '']) {
    await synopsis.fill(value);
    await librarian.getByRole('button', { name: 'Salvar' }).click();
    await expect(librarian.getByText('Livro salvo.')).toBeFocused();
    await librarian.reload();
    await expect(synopsis).toHaveValue(value);
  }

  const first = await enter(browser, 'Entrar como aluno');
  await expect(first.getByRole('link', { name: /Dom Casmurro/ })).toBeVisible();
  await expect(first.getByText('Disputa')).toHaveCount(0);
  await first.getByRole('link', { name: 'Meus livros' }).click();
  await expect(first.getByText('Você não tem livros nem pedidos.')).toBeVisible();
  await first.getByRole('link', { name: 'Catálogo', exact: true }).click();
  await first.getByPlaceholder('Título ou autor').fill('despejo');
  await first.getByRole('button', { name: 'Buscar' }).click();
  await first.getByRole('link', { name: TITLE }).click();
  await first.getByRole('button', { name: 'Pedir este livro' }).click();
  await expect(first.getByText('Separado para você.')).toBeVisible();
  await expect(first.getByText(/Retire no balcão até \d{2}\/\d{2} às \d{2}:\d{2}\./)).toBeVisible();
  await noSideScroll(first);

  const demo = await (await request.get('http://localhost:3334/demo/accounts')).json();
  const firstName = await first.getByText(/^Aluno \d+$/).textContent();
  const other = demo.accounts.find(
    (a: { role: string; email: string }) =>
      a.role === 'STUDENT' && a.email !== `aluno${firstName!.split(' ')[1]}@demo.tombo.local`,
  );
  const second = await (await browser.newContext()).newPage();
  await second.goto('/entrar');
  await second.getByLabel('E-mail').fill(other.email);
  await second.getByLabel('Senha', { exact: true }).fill(demo.password);
  await second.getByRole('button', { name: 'Entrar', exact: true }).click();
  await second.getByRole('link', { name: TITLE }).click();
  await second.getByRole('button', { name: 'Entrar na fila' }).click();
  await expect(second.getByText('Na fila, posição 1.')).toBeVisible();

  await librarian.goto('/biblioteca');
  await noSideScroll(librarian);
  await card(librarian, TITLE).getByRole('button', { name: 'Entregar' }).click();
  await expect(librarian.getByText('Retirada confirmada')).toBeVisible();
  await first.reload();
  await expect(card(first, TITLE)).toContainText('Devolver até');

  const damaged = card(librarian, TITLE).getByRole('checkbox');
  await damaged.check();
  let asked = '';
  librarian.once('dialog', (dialog) => {
    asked = dialog.message();
    void dialog.dismiss();
  });
  await card(librarian, TITLE).getByRole('button', { name: 'Receber' }).click();
  await expect.poll(() => asked).toContain('sai de circulação');
  await expect(card(librarian, TITLE).getByRole('button', { name: 'Receber' })).toBeEnabled();
  await first.reload();
  await expect(card(first, TITLE)).toContainText('Devolver até');

  // o React limpa o formulário depois de um envio; garante a caixa desmarcada
  await damaged.uncheck();
  await card(librarian, TITLE).getByRole('button', { name: 'Receber' }).click();
  await expect(librarian.getByText('Devolução registrada.')).toBeVisible();
  await second.reload();
  await expect(second.getByText('Separado para você.')).toBeVisible();
});

test('sessão: guarda por papel, renovação e saída', async ({ browser, page }) => {
  await page.goto('/aluno');
  await expect(page).toHaveURL(/\/entrar$/);

  const student = await enter(browser, 'Entrar como aluno');
  await student.goto('/biblioteca');
  await expect(student).toHaveURL(/\/aluno$/);

  // o cookie de acesso venceu: o proxy renova sem pedir login
  await student.context().clearCookies({ name: 'tombo_access' });
  await student.goto('/aluno/meus-livros');
  await expect(student.getByRole('heading', { name: 'Meus livros' })).toBeVisible();
  const names = (await student.context().cookies()).map((c) => c.name);
  expect(names).toContain('tombo_access');
  expect(await student.evaluate(() => document.cookie)).toBe('');

  // sessão que o servidor já não reconhece (ex.: demonstração reiniciada): volta a pedir login
  const cookies = await student.context().cookies();
  await student.context().clearCookies();
  await student.context().addCookies(
    cookies.filter((c) => c.name === 'tombo_refresh').map((c) => ({ ...c, value: 'revogado' })),
  );
  await student.goto('/aluno');
  await expect(student).toHaveURL(/\/entrar$/);
  await student.getByRole('button', { name: 'Entrar como aluno' }).click();

  await student.getByRole('button', { name: 'Sair' }).click();
  await expect(student).toHaveURL('http://localhost:3002/');
  await student.goto('/aluno');
  await expect(student).toHaveURL(/\/entrar$/);
});

test('landing: a disputa roda de verdade', async ({ page }) => {
  await page.goto('/');
  await noSideScroll(page);
  await page.getByRole('button', { name: '10 alunos pedem ao mesmo tempo' }).click();
  await expect(page.getByText('Um levou o livro.')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'livro separado' })).toHaveCount(1);
  await expect(page.getByRole('listitem').filter({ hasText: /º na fila/ })).toHaveCount(9);
});

test('teclado e movimento reduzido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await page.locator('.circle-draw path').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await page.screenshot({ path: 'test-results/landing-375.png', fullPage: true });

  const tabTo = async (name: string) => {
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      if ((await page.evaluate(() => document.activeElement?.textContent)) === name) return;
    }
    throw new Error(`o teclado não chegou em ${name}`);
  };
  await tabTo('Entrar');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/entrar$/);
  await tabTo('Entrar como aluno');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/aluno$/);
  await tabTo('Meus livros');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Meus livros' })).toBeVisible();
});
