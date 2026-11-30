import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/latest/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

export const getPostsDuration = new Trend('get_posts', true);
export const createPostDuration = new Trend('create_post', true);
export const RateContentOK = new Rate('content_OK');

export const options = {
  startVUs: 7,
  thresholds: {
    http_req_duration: ['p(90)<6800'],
    http_req_failed: ['rate<0.25']
  },
  stages: [
    { duration: '1m', target: 40 },
    { duration: '1m30s', target: 92 },
    { duration: '30s', target: 92 },
    { duration: '30s', target: 0 }
  ]
};

export function handleSummary(data) {
  return {
    './src/output/index.html': htmlReport(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true })
  };
}

export default function () {
  const baseUrl = 'https://jsonplaceholder.typicode.com';

  const params = {
    headers: {
      'Content-Type': 'application/json'
    }
  };

  // Cenário 1: listar posts (GET)
  const resList = http.get(`${baseUrl}/posts`, params);
  getPostsDuration.add(resList.timings.duration);
  RateContentOK.add(resList.status === 200);
  check(resList, {
    'GET /posts - status 200': (r) => r.status === 200,
    'GET /posts - retorna lista': (r) => Array.isArray(r.json())
  });

  // Cenário 2: buscar um post específico (GET por id)
  const resOne = http.get(`${baseUrl}/posts/1`, params);
  check(resOne, {
    'GET /posts/1 - status 200': (r) => r.status === 200,
    'GET /posts/1 - id correto': (r) => r.json('id') === 1
  });

  // Cenário 3: criar um post (POST)
  const payload = JSON.stringify({
    title: 'teste k6',
    body: 'teste de carga',
    userId: 1
  });
  const resCreate = http.post(`${baseUrl}/posts`, payload, params);
  createPostDuration.add(resCreate.timings.duration);
  check(resCreate, {
    'POST /posts - status 201': (r) => r.status === 201,
    'POST /posts - retorna id': (r) => r.json('id') !== undefined
  });

  sleep(1);
}