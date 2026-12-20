import { expect, test, type Page } from '@playwright/test';

// Screen sizes the clock is shown on: phones, tablets, laptops and TVs.
const viewports = [
  { name: 'phone', width: 375, height: 667 },
  { name: 'large phone', width: 390, height: 844 },
  { name: 'phone sideways', width: 667, height: 375 },
  { name: 'large phone sideways', width: 844, height: 390 },
  { name: 'tablet portrait', width: 768, height: 1024 },
  { name: 'tablet landscape', width: 1024, height: 768 },
  { name: 'small laptop', width: 1280, height: 720 },
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'large laptop', width: 1440, height: 900 },
  { name: 'TV', width: 1920, height: 1080 },
];

// Every element in the timer card must stay inside the card's border.
async function elementsOutsideTimerCard(page: Page) {
  return page.getByTestId('timer-card').evaluate((card) => {
    const bounds = card.getBoundingClientRect();
    const tolerance = 1;
    return [...card.querySelectorAll('*')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        return (
          r.top < bounds.top - tolerance ||
          r.bottom > bounds.bottom + tolerance ||
          r.left < bounds.left - tolerance ||
          r.right > bounds.right + tolerance
        );
      })
      .map((el) => el.textContent?.trim() || el.tagName.toLowerCase());
  });
}

async function openClock(page: Page) {
  await page.goto('./');
  await expect(page.getByRole('timer')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const { name, width, height } of viewports) {
  test.describe(`${name} (${width}×${height})`, () => {
    test.use({ viewport: { width, height } });

    test('the timer card holds the clock, level and play button', async ({ page }) => {
      await openClock(page);
      expect(await elementsOutsideTimerCard(page)).toEqual([]);
      await expect(page.getByRole('button', { name: 'Play' })).toBeInViewport();
    });

    test('the page does not scroll sideways', async ({ page }) => {
      await openClock(page);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(width);
    });
  });
}
