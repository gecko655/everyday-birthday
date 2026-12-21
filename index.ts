import { DateTime } from "luxon";
import puppeteer from "puppeteer";

function getISOFormat(year: string, month: string, day: string) {
  return (
    `${year}-` +
    `${String(month).padStart(2, "0")}-` +
    `${String(day).padStart(2, "0")}`
  );
}

const twitterID = process.env.TWITTER_ID!;
let year = process.env.YEAR!;
const AUTH_TOKEN = process.env.AUTH_TOKEN!;
const utcOffset = process.env.UTC_OFFSET || "UTC+9"; // default to 'JST'

const date = DateTime.now().setZone(utcOffset);
const currentYear = date.year;
const month = String(date.month);
const day = String(date.day);

// Check date is valid.
if (!DateTime.fromISO(getISOFormat(year, month, day)).isValid) {
  // Recover if today is leap year day
  if (month !== "2" || day !== "29") {
    throw new Error(`Invalid date(year:${year}, month:${month}, day:${day})`);
  }
  // In this case, today is leap year day(Feb 29th) but your birth year does not have that day.
  // Find other year that fits leap year day as your birthday.
  while (!DateTime.fromISO(getISOFormat(year, month, day)).isValid) {
    year = String(+year - 1);
  }
}

(async () => {
  const browser = await puppeteer.launch({
    // headless: false,
  });
  try {
    const page = await browser.newPage();
    page.setDefaultNavigationTimeout(60 * 1000);

    await browser.setCookie({
      name: "auth_token",
      value: AUTH_TOKEN,
      domain: ".x.com",
    });
    console.log(`Go to user page`);
    await page.goto(`https://twitter.com/${twitterID}`);
    console.log(`Open profile setting page`);

    await page.goto(`https://twitter.com/settings/profile`);
    await page.waitForSelector(
      '[data-slot="xds-modal-scroller"] button:has(svg[data-icon="icon-calendar"])',
    );
    await new Promise((r) => setTimeout(r, 3000)); // 適当に待つ
    await page.click(
      '[data-slot="xds-modal-scroller"] button:has(svg[data-icon="icon-calendar"])',
    );
    await page.waitForSelector(
      'div[data-slot="xds-modal-footer-actions"] button[data-autofocus="true"]',
    );
    await page.click(
      'div[data-slot="xds-modal-footer-actions"] button[data-autofocus="true"]',
    );

    console.log(
      `Setting ${twitterID}'s birthday to ${getISOFormat(year, month, day)}`,
    );

    const mdyButtons = await page.$$('button[role="combobox"]');
    for (const el of mdyButtons) {
      await el.click();
    }

    console.log("Selecting day");
    const dOption = await page.$(
      `[data-slot="xds-select-list"]:has(> :nth-child(31):last-child) [role="option"]:nth-child(${day})`,
    );
    await dOption?.evaluate((el) => (el as HTMLElement).click());
    console.log("Selecting month");
    const mOption = await page.$(
      `[data-slot="xds-select-list"]:has(> :nth-child(12):last-child) [role="option"]:nth-child(${month})`,
    );
    await mOption?.evaluate((el) => (el as HTMLElement).click());
    console.log("Selecting year");
    const yOption = await page.$(
      `[data-slot="xds-select-list"]:has(> :nth-child(33)) [role="option"]:nth-child(${currentYear - Number(year) + 1})`,
    );
    await yOption?.evaluate((el) => (el as HTMLElement).click());

    await new Promise((r) => setTimeout(r, 3000)); // 適当に待つ

    console.log(`Save birthday`);
    await page.click(
      '[data-edit-profile-bar="true"] button:nth-child(3):last-child',
    );
    await page.waitForSelector(
      'div[data-slot="xds-modal-footer-actions"] button[data-autofocus="true"]',
    );
    await page.click(
      'div[data-slot="xds-modal-footer-actions"] button[data-autofocus="true"]',
      { checkCoverage: false },
    );
    await new Promise((r) => setTimeout(r, 3000)); // 適当に待つ

    console.log("done!");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.log(e);
  process.exitCode = 1;
});
