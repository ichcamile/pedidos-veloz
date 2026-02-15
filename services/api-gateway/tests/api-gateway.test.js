const request = require('supertest');
const app = require('../src/index');

describe('API Gateway', () => {
    describe('Health Check', () => {
        test('GET /health should return healthy status', async () => {
            const response = await request(app)
                .get('/health')
                .expect('Content-Type', /json/)
                .expect(200);

            expect(response.body).toHaveProperty('status', 'healthy');
            expect(response.body).toHaveProperty('service', 'api-gateway');
            expect(response.body).toHaveProperty('timestamp');
        });
    });

    describe('Metrics', () => {
        test('GET /metrics should return prometheus metrics', async () => {
            const response = await request(app)
                .get('/metrics')
                .expect(200);

            expect(response.text).toContain('http_requests_total');
        });
    });

    describe('404 Handler', () => {
        test('Unknown route should return 404', async () => {
            const response = await request(app)
                .get('/unknown-route')
                .expect('Content-Type', /json/)
                .expect(404);

            expect(response.body).toHaveProperty('error', 'Not Found');
        });
    });
});
