import { test, expect } from '@playwright/test'

test.describe('Login', () => {
  test('redirige vers /login si non connecté', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
  })

  test('affiche une erreur avec de mauvais credentials', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#email', 'wrong@test.fr')
    await page.fill('#password', 'badpass')
    await page.click('button[type="submit"]')
    await expect(page.locator('.text-destructive')).toBeVisible()
  })

  test('redirige vers / après login réussi', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#email', process.env.TEST_ADMIN_EMAIL ?? 'admin@relancespme.fr')
    await page.fill('#password', process.env.TEST_ADMIN_PASSWORD ?? 'adminpassword')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/')
    await expect(page.locator('text=Dashboard')).toBeVisible()
  })
})
