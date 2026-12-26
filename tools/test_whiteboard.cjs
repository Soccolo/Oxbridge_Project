// Serve the repo at http://127.0.0.1:8765 and run with Node, Playwright and Chrome.
// No Firebase room is created.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto((process.env.SITE_URL || 'http://127.0.0.1:8765')+'/whiteboard.html');
    const src = page.locator('#wbSrc'), frame = page.locator('.wb-blank');
    const ink = () => page.evaluate(() => JSON.parse(localStorage.getItem('wb.ink')));
    const type = async value => {
      await src.fill(value);
      await page.waitForFunction(v => JSON.parse(localStorage.getItem('wb.src'))===v, value);
    };
    const stroke = async (target,from,to) => {
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      await page.mouse.move(box.x+from*box.width,box.y+box.height/2);
      await page.mouse.down();
      await page.mouse.move(box.x+to*box.width,box.y+box.height/2,{steps:8});
      await page.mouse.up();
    };
    await page.waitForSelector('#wbContent > *');
    await type('text: above\n'.repeat(18)+'text: end');
    await page.click('#wbBlank');
    await frame.waitFor();
    await stroke(frame,.2,.8);
    const original = (await ink())[0];
    assert(original.anchor.image);
    const text = await src.inputValue();
    await type('text: inserted\n'+text);
    const shifted = (await ink())[0];
    assert(shifted.pts[0][1]>original.pts[0][1]);
    await page.click('#wbPen');
    await page.getByTitle('Make this picture smaller').click();
    await page.getByTitle('Move picture up one line').click();
    const moved = (await ink())[0];
    assert(moved.pts[0][1]<shifted.pts[0][1]);
    assert(Math.abs(moved.pts[0][0]-moved.anchor.left-.2*moved.anchor.width)<2);
    await page.reload();
    await frame.waitFor();
    await page.click('#wbErase');
    await stroke(frame,.5,.5);
    assert.equal((await ink()).length,2);
    await page.click('#wbErase');
    await page.getByTitle('Take this picture off the board').click();
    assert.deepEqual(await ink(),[]);

    // An ordinary pen annotation and a board saved before anchors existed.
    await type('text: first\ntext: target');
    await page.click('#wbPen');
    await stroke(page.locator('.wb-text').last(),.3,.6);
    const [mark] = await ink();
    delete mark.anchor;
    await page.evaluate(st => localStorage.setItem('wb.ink',JSON.stringify([st])),mark);
    await page.reload();
    await page.waitForSelector('.wb-text');
    await type('text: inserted\ntext: first\ntext: target');
    const [after] = await ink();
    assert.equal(after.anchor.line,2);
    assert(after.pts[0][1]>mark.pts[0][1]);
    await type('text: first\ntext: target');
    assert((await ink())[0].pts.every(([x,y],i) => Math.hypot(x-mark.pts[i][0],y-mark.pts[i][1])<.01));
    await page.click('#wbClear');
    await page.click('#wbPen');
    await stroke(page.locator('#wbOverlay'),.15,.45);
    const [tail] = await ink();
    await type('text: new paragraph above the sketch\n');
    assert((await ink())[0].pts[0][1]>tail.pts[0][1]);
    assert.deepEqual(errors,[]);
    console.log('PASS: frame, reflow, resize, move, reload, eraser, removal, legacy ink');
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
