const UA = 'Mozilla/5.0 (compatible; BorsaAI/1.0; +https://borsaai.app)';

async function testHouseXml() {
  const year = new Date().getFullYear();
  const url = `https://disclosures-clerk.house.gov/public_disc/financial-pdfs/${year}FD.xml`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  console.log('house xml', res.status);
  const xml = await res.text();
  const ptrCount = (xml.match(/<FilingType>P<\/FilingType>/g) || []).length;
  const trump = xml.includes('Trump') || xml.includes('trump');
  console.log('ptr filings', ptrCount, 'has trump mention', trump);
  const sample = xml.match(/<Member>[\s\S]*?Trump[\s\S]*?<\/Member>/i);
  if (sample) console.log(sample[0].slice(0, 500));
}

async function testSenate() {
  const base = 'https://efdsearch.senate.gov';
  const jar = {};
  const storeCookies = (res) => {
    const raw = res.headers.get('set-cookie') || '';
    raw.split(/,(?=[^;]+?=)/).forEach((part) => {
      const [pair] = part.split(';');
      const eq = pair.indexOf('=');
      if (eq > 0) jar[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
    });
  };
  const cookies = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');

  let res = await fetch(`${base}/search/home/`, { headers: { 'User-Agent': UA } });
  storeCookies(res);
  const html = await res.text();
  const csrf = html.match(/name="csrfmiddlewaretoken" value="([^"]+)"/)?.[1];
  console.log('senate csrf', Boolean(csrf));

  res = await fetch(`${base}/search/home/`, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookies(),
      Referer: `${base}/search/home/`,
    },
    body: `csrfmiddlewaretoken=${encodeURIComponent(csrf)}&prohibition_agreement=1`,
    redirect: 'manual',
  });
  storeCookies(res);
  console.log('senate agree', res.status);

  const dataUrl = `${base}/search/report/data/?draw=1&start=0&length=3&report_types=11&filer_types=1`;
  res = await fetch(dataUrl, {
    headers: {
      'User-Agent': UA,
      Cookie: cookies(),
      'X-Requested-With': 'XMLHttpRequest',
      Referer: `${base}/search/home/`,
    },
  });
  console.log('senate data', res.status);
  const json = await res.json();
  console.log('senate sample', JSON.stringify(json?.data?.[0] || json).slice(0, 800));
}

async function testQuiver() {
  const res = await fetch('https://api.quiverquant.com/beta/live/congresstrading', {
    headers: { 'User-Agent': UA },
  });
  console.log('quiver', res.status, (await res.text()).slice(0, 200));
}

async function testSecEfts() {
  const q = encodeURIComponent('"periodic transaction report"');
  const url = `https://efts.sec.gov/LATEST/search-index?q=${q}&forms=3,4,5&dateRange=custom&startdt=2025-01-01&enddt=2026-12-31&from=0&size=3`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  console.log('sec efts', res.status);
  const json = await res.json();
  console.log('efts hits', json?.hits?.total?.value, JSON.stringify(json?.hits?.hits?.[0] || {}).slice(0, 400));
}

testHouseXml()
  .then(testSenate)
  .then(testQuiver)
  .then(testSecEfts)
  .catch((e) => console.error(e));
