async function sendJson(method, url, body) {
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body ?? {}),
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(data?.error?.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    error.code = data?.error?.code;
    error.fields = data?.error?.fields;
    throw error;
  }
  return data;
}

export function postJson(url, body) {
  return sendJson('POST', url, body ?? {});
}

export function patchJson(url, body) {
  return sendJson('PATCH', url, body ?? {});
}

export function putJson(url, body) {
  return sendJson('PUT', url, body ?? {});
}

export function deleteJson(url) {
  return sendJson('DELETE', url);
}
