(async () => {
  const token = localStorage.getItem('base44_access_token');
  if (!token) { console.error('No token found in localStorage'); return; }

  const appId = '6993c32ea9b395384e8b7f61';
  const companyId = '699bc3c65ff184d7ed8449e5';
  const entities = ['SOP', 'WorkOrder', 'Department'];
  const results = {};

  for (const entity of entities) {
    console.log('Fetching ' + entity + '...');
    let allRecords = [];
    let page = 0;
    let keepFetching = true;

    while (keepFetching) {
      const q = encodeURIComponent(JSON.stringify({ company_id: companyId }));
      const url = '/api/apps/' + appId + '/entities/' + entity + '?q=' + q + '&sort=-updated_date&limit=500&skip=' + (page * 500);
      try {
        const res = await fetch(url, { headers: { 'Authorization': 'Bearer ' + token } });
        const body = await res.json();
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const records = Array.isArray(body) ? body : (Array.isArray(body.data) ? body.data : null);
        if (!records) { results[entity] = body; keepFetching = false; break; }
        allRecords = allRecords.concat(records);
        keepFetching = records.length === 500;
        if (keepFetching) page++;
      } catch (err) {
        console.error(entity + ' failed:', err.message);
        results[entity] = { error: err.message };
        keepFetching = false;
      }
    }

    if (!results[entity]) {
      results[entity] = allRecords;
      console.log(entity + ': ' + allRecords.length + ' records');
    }
  }

  // Store globally so it can be accessed after
  window.__sopData = results;
  console.log('Data stored in window.__sopData');
  console.log('SOP EXPORT DATA BELOW - SELECT ALL AND COPY:');
  console.log(JSON.stringify(results));
})();
