// CloudFront Function (runtime cloudfront-js-2.0) — Viewer Request do Default Behavior (*)
// 1. Redireciona www.<dominio> -> <dominio> (301) para alinhar Origin ao csrfGuard
// 2. Normaliza barra final /projetos/ -> /projetos
// 3. Remove todas as query strings quando URI != /projetos (anti cache-busting DoS)
// 4. Em /projetos, mantém exclusivamente ?area= em {fullstack, dados, rpa} antes da Cache Key

var ALLOWED_AREAS = {
  fullstack: true,
  dados: true,
  rpa: true,
};

function handler(event) {
  var request = event.request;
  var headers = request.headers || {};
  var hostHeader = headers.host && headers.host.value ? headers.host.value.toLowerCase() : '';

  // 1. Redirect 301 de www.<dominio> para domínio apex canônico
  if (hostHeader.indexOf('www.') === 0) {
    var canonicalHost = hostHeader.slice(4);
    var location = 'https://' + canonicalHost + request.uri;
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: { value: location },
        'cache-control': { value: 'public, max-age=86400' },
      },
    };
  }

  // 2. Normaliza barra final em /projetos/
  if (request.uri === '/projetos/') {
    request.uri = '/projetos';
  }

  // 3 & 4. Higienização estrita de query strings antes da Cache Key
  if (request.uri === '/projetos') {
    var qs = request.querystring || {};
    var areaParam = qs.area && qs.area.value ? qs.area.value.toLowerCase() : '';
    if (ALLOWED_AREAS[areaParam]) {
      request.querystring = { area: { value: areaParam } };
    } else {
      request.querystring = {};
    }
  } else {
    request.querystring = {};
  }

  return request;
}
