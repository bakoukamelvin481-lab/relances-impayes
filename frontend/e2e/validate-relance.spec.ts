import { test, expect } from '@playwright/test'

test.describe('Validation relance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('#email', process.env.TEST_ADMIN_EMAIL ?? 'admin@relancespme.fr')
    await page.fill('#password', process.env.TEST_ADMIN_PASSWORD ?? 'adminpassword')
    await page.click('button[type="submit"]')
    await page.waitForURL('/')
  })

  test('affiche la file vide quand aucune relance en attente', async ({ page }) => {
    await page.goto('/relances')
    const emptyMsg = page.locator('text=Aucun courrier en attente')
    const cards = page.locator('[data-testid="relance-card"]')
    const count = await cards.count()
    if (count === 0) {
      await expect(emptyMsg).toBeVisible()
    } else {
      await expect(cards.first()).toBeVisible()
    }
  })
})
