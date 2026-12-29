// Serve the repo at http://127.0.0.1:8765 and run with Node, Playwright and Chrome.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const site = process.env.SITE_URL || 'http://127.0.0.1:8765';

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const tutor = await browser.newPage();
    const student = await browser.newPage({viewport: {width: 375, height: 812}});
    const errors = [];
    for (const page of [tutor, student]) {
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'assert') errors.push(m.text()); });
      page.on('dialog', d => {
        if (d.type() !== 'confirm') errors.push(d.message());
        d.accept();
      });
    }
    const button = (page, name) => page.getByRole('button', {name, exact: true});
    async function downloadPaper(page, trigger, paper) {
      const [file] = await Promise.all([page.waitForEvent('download', {timeout: 30000}), trigger.click()]);
      assert.equal(file.suggestedFilename(), paper.title + '.pdf');
      const bytes = [];
      for await (const chunk of await file.createReadStream()) bytes.push(chunk);
      const pdf = Buffer.concat(bytes).toString('latin1');
      assert(pdf.startsWith('%PDF-') && pdf.trimEnd().endsWith('%%EOF'));
      assert.deepEqual([...pdf.matchAll(/\(Question (\d+)\) Tj/g)].map(m => +m[1]), paper.qs.map((_, i) => i+1));
      assert.equal((pdf.match(/\/Subtype \/Image\b/g) || []).length, paper.qs.length);
      assert.equal(await page.locator('.paper-pdf').count(), 0);
      // The time of creation and random PDF identifier differ across downloads.
      return pdf.replace(/\/CreationDate.*|\/ID .*/g, '');
    }
    await tutor.goto(site + '/assess.html');
    await button(tutor, 'Generate both papers').click();
    await tutor.waitForSelector('.saved');
    assert.equal(await tutor.locator('.saved').count(), 2);
    const saved = await tutor.evaluate(() => load('ap.tests', []));
    assert.equal(saved.length, 2);
    assert.notEqual(saved[0].id, saved[1].id);
    assert.equal(new Set(saved.flatMap(t => t.qs.map(q => q.src))).size, 40);

    // Check repeated draws against the original banks, including tutor keys and topic tags.
    const mixes = await tutor.evaluate(() => {
      const byId = new Map([...TMUA_DB.questions, ...MAT_DB.questions].map(q => [q.id, q]));
      const counts = {1: [], 2: []};
      for (let run = 0; run < 100; run++) {
        const used = new Set(), ids = new Set();
        for (const paper of [1, 2]) {
          const t = tmuaMock(TMUA_DB, paper, MAT_DB, practiceBank, used);
          if (t.qs.length !== 20 || t.mins !== 75 || total(t) !== 20) throw Error(t.title);
          let tmua = 0, mat = 0, arena = 0, logic = 0, arenaLogic = 0;
          for (const [i, q] of t.qs.entries()) {
            if (ids.has(q.src) || q.type !== 'mcq' || q.marks !== 1 || !q.options[q.answer]) throw Error(q.src);
            ids.add(q.src);
            const ref = byId.get(q.src);
            if (ref?.topics.includes('logic') || ref?.topics.includes('algorithms') || ref?.id === '2022b-Q1E') logic++;
            if (q.img?.startsWith('tmua/')) {
              tmua++;
              if (!ref.paper.endsWith('-p'+paper) || ref.number !== i+1 || q.options[q.answer] !== ref.answer) throw Error(q.src);
            } else if (q.img?.startsWith('mat/')) {
              mat++;
              if (ref.kind !== 'mc' || ref.code !== 'Q1'+letter(i>>1) || q.options[q.answer] !== '('+matAnswer(ref)+')') throw Error(q.src);
            } else {
              arena++;
              const item = practiceBank[Number(q.src.split(' · ')[1])-1];
              if (q.answer !== item.a || !q.model || !q.text || /<br>|&[lg]t;|<strong>/.test(q.text)) throw Error(q.src);
              if (item.t === 'logic' || item.set === 'challenge') arenaLogic++;
            }
          }
          if (paper === 1 ? logic + arenaLogic !== 0 : arenaLogic < 2) throw Error(t.title);
          counts[paper].push({tmua, mat, arena});
        }
      }
      return counts;
    });
    for (const [paper, draws] of Object.entries(mixes)) {
      for (const source of ['tmua', 'mat', 'arena']) {
        const counts = draws.map(d => d[source]);
        assert(Math.min(...counts) >= 1, 'Missing ' + source + ' on Paper ' + paper);
        assert(new Set(counts).size > 1, 'Fixed ' + source + ' count on Paper ' + paper);
      }
      console.log('Paper', paper, 'distinct source mixes:', new Set(draws.map(d => JSON.stringify(d))).size);
    }

    await tutor.reload();
    const blank = await downloadPaper(tutor, button(tutor, 'Download PDF').nth(1), saved[1]);
    // The final diagram in this full-page MAT scan reaches row 699.
    const scanHeight = await tutor.evaluate(async () => {
      const scan = await questionImage(null, {img: 'mat/img/2020b/Q1E.png', type: 'mcq', options: ['(a)', '(b)']}, 1);
      return scan.height;
    });
    assert(scanHeight >= 699 && scanHeight < 750);
    await button(tutor, 'Student link').nth(1).click();
    const link = await tutor.locator('textarea').inputValue();
    const payload = JSON.parse(Buffer.from(link.split('#t=')[1], 'base64url'));
    for (const q of payload.qs) {
      for (const k of ['answer', 'model', 'sol', 'src']) assert(!(k in q));
    }
    await student.goto(link);
    assert.equal(await student.locator('script[src*="questions.js"], script[src*="practice-bank.js"]').count(), 0);
    await student.locator('#app input').fill('Test Student');
    const startCopy = await downloadPaper(student, button(student, 'Start & download PDF'), saved[1]);
    assert(startCopy === blank, 'The student and tutor should get the same blank paper');
    assert.equal(await student.locator('fieldset').count(), 20);
    const images = saved[1].qs.filter(q => q.img).length;
    assert.equal(await student.locator('.qimg').count(), images);
    await student.evaluate(() => Promise.all(Array.from(document.querySelectorAll('.qimg'), img => {
      img.loading = 'eager';
      return img.decode();
    })));
    assert.equal(await student.locator('.katex-error').count(), 0);
    assert.match(await student.locator('#timer').textContent(), /left/);
    await student.evaluate(qs => {
      qs.forEach((q, i) => document.querySelectorAll('input[name="q'+i+'"]')[q.answer].click());
    }, saved[1].qs);
    await student.reload();
    assert.equal(await student.locator('input:checked').count(), 20);
    const inProgress = await downloadPaper(student, button(student, 'Download PDF'), saved[1]);
    assert(inProgress === blank, 'The PDF must not include the student’s name or selected answers');
    assert.equal(await student.locator('input:checked').count(), 20);
    await button(student, 'Submit').click();
    const code = await student.locator('textarea').inputValue();
    assert.equal(await button(student, 'Download PDF').count(), 1);
    assert.equal(await button(student, 'Download answers').count(), 1);
    await button(tutor, 'Back').click();
    await button(tutor, 'Mark a submission').click();
    await tutor.locator('textarea').fill(code);
    await button(tutor, 'Open').click();
    await tutor.getByText('Score: 20 / 20 (100%)', {exact: true}).waitFor();
    assert.equal(await tutor.getByText('Worked solution', {exact: true}).count(), saved[1].qs.length - images);
    assert.equal(await tutor.locator('.katex-error').count(), 0);
    await button(tutor, 'Dashboard').click();
    for (const [name, n] of [['Paper 1 only', 20], ['Paper 2 only', 20], ['MAT mock', 14]]) {
      await button(tutor, name).click();
      await tutor.waitForSelector('fieldset');
      assert.equal(await tutor.locator('fieldset').count(), n);
      await button(tutor, 'Done').click();
    }
    assert.equal(await tutor.evaluate(() => load('ap.tests', []).length), 5);
    assert.deepEqual(errors, []);
    console.log('PASS: 100 mock pairs, logic placement, student link, tutor and student PDFs, autosave, marking and separate generators');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
