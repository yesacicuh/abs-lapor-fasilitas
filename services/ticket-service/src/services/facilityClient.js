const axios = require('axios');
const CircuitBreaker = require('opossum');
const { ProblemError } = require('../middlewares/problemHandler');
const { baseLogger } = require('../middlewares/correlation');

const FACILITY_SERVICE_URL = process.env.FACILITY_SERVICE_URL || 'http://localhost:3001';
const REQUEST_TIMEOUT_MS = Number(process.env.FACILITY_TIMEOUT_MS || 2500);
const MAX_RETRIES = 2;

async function fetchFacilityWithRetry({ facilityId, token, correlationId, log }) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
    try {
      const response = await axios.get(`${FACILITY_SERVICE_URL}/facilities/${facilityId}`, {
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Correlation-ID': correlationId,
        },
      });
      return response.data;
    } catch (err) {
      // Jika facility-service merespons 404 (fasilitas memang tidak ada), jangan di-retry
      if (err.response && err.response.status === 404) {
        const notFoundErr = new ProblemError({
          status: 404,
          title: 'Facility Not Found',
          detail: `Fasilitas dengan ID '${facilityId}' tidak ditemukan di sistem.`,
          type: 'https://laporfasilitas.local/errors/facility-not-found',
        });
        notFoundErr.isBusinessError = true;
        throw notFoundErr;
      }

      lastError = err;
      if (log) {
        log.warn(
          { attempt, facility_id: facilityId, error: err.message },
          'Percobaan panggilan ke facility-service gagal'
        );
      }
    }
  }

  throw lastError;
}

const breakerOptions = {
  timeout: (REQUEST_TIMEOUT_MS + 500) * (MAX_RETRIES + 1),
  errorThresholdPercentage: 50,
  resetTimeout: 10000, // Otomatis mencoba pulih (HALF-OPEN -> CLOSED) setelah 10 detik
  errorFilter: (err) => Boolean(err.isBusinessError), // 404 bukan kegagalan infrastruktur
};

const facilityBreaker = new CircuitBreaker(fetchFacilityWithRetry, breakerOptions);

facilityBreaker.on('open', () => {
  baseLogger.warn({ circuit: 'facility-service', state: 'OPEN' }, 'Circuit breaker terbuka');
});
facilityBreaker.on('halfOpen', () => {
  baseLogger.info({ circuit: 'facility-service', state: 'HALF_OPEN' }, 'Circuit breaker menguji pemulihan');
});
facilityBreaker.on('close', () => {
  baseLogger.info({ circuit: 'facility-service', state: 'CLOSED' }, 'Circuit breaker kembali normal');
});

async function verifyFacility({ facilityId, token, correlationId, log }) {
  try {
    const facility = await facilityBreaker.fire({ facilityId, token, correlationId, log });
    return {
      verified: true,
      verificationStatus: 'VERIFIED',
      facility,
    };
  } catch (err) {
    if (err.isBusinessError) {
      throw err;
    }

    if (log) {
      log.warn(
        { facility_id: facilityId, circuit_state: facilityBreaker.opened ? 'OPEN' : 'CLOSED', reason: err.message },
        'Fallback aktif: tiket tetap dibuat dengan status PENDING_VERIFICATION'
      );
    }

    return {
      verified: false,
      verificationStatus: 'PENDING_VERIFICATION',
      facility: null,
    };
  }
}

module.exports = {
  verifyFacility,
  facilityBreaker,
};