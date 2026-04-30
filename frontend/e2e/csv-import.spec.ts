import { test, expect } from '@playwright/test'
import path from 'path'
import fs from 'fs'
import os from 'os'

test.describe('Import CSV', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('#email', process.env.TEST_ADMIN_EMAIL ?? 'admin@relancespme.fr')
    await page.fill('#password', process.env.TEST_ADMIN_PASSWORD ?? 'adminpassword')
    await page.click('button[type="submit"]')
    await page.waitForURL('/')
  })

  test('importe un CSV valide et affiche le résultat', async ({ page }) => {
    const csvContent = [
      'numero,client_nom,client_email,montant,date_emission,date_echeance',
      'FAC-E2E-001,Test Client,test@client.fr,999.00,2026-01-01,2026-02-01',
    ].join('\n')
    const tmpPath = path.join(os.tmpdir(), 'test-import.csv')
    fs.writeFileSync(tmpPath, csvContent)

    await page.goto('/factures')

    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles(tmpPath)

    await expect(page.locator('text=1 lignes détectées')).toBeVisible()

    await page.click("text=Confirmer l'import")

    await expect(page.locator('[data-sonner-toast]')).toContainText('importées')

    fs.unlinkSync(tmpPath)
  })
})
