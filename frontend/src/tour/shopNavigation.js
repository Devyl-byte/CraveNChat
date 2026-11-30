export function shopPath(accountId, section = 'directory', outletId) {
    const params = new URLSearchParams();
    if (section !== 'directory') params.set('section', section);
    if (accountId) params.set('account', accountId);
    if (outletId) params.set('outlet', outletId);
    const query = params.toString();
    return (section === 'directory' ? '/' : '/tour/customer') + (query ? '?' + query : '');
}
