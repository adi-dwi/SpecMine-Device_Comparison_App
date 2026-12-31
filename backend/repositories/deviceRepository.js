import { query } from "../config/db.js";
import { normalizeDevice } from "../utils/normalizeDevice.js";
import { buildDeviceBrandsQuery, buildDeviceCatalogQuery, buildSimilarDevicesQuery } from "./deviceQuery.js";

const buildDeviceFromRow = (row) => {
  const { payload, ...rowFields } = row;

  if (payload && typeof payload === "object") {
    return normalizeDevice({
      ...rowFields,
      ...payload,
    });
  }

  return normalizeDevice(rowFields);
};

const getDeviceCatalog = async (filters) => {
  const { countSql, dataSql, params, filterParams } = buildDeviceCatalogQuery(filters);
  const [countResult, dataResult] = await Promise.all([
    query(countSql, filterParams),
    query(dataSql, params),
  ]);

  return {
    devices: dataResult.rows.map(buildDeviceFromRow).filter((device) => device !== null),
    total: countResult.rows[0]?.count ?? 0,
  };
};

const getDeviceBrands = async (category = "") => {
  const { sql, params } = buildDeviceBrandsQuery(category);
  const { rows } = await query(sql, params);
  return rows.map((row) => row.brand);
};

const getDeviceById = async (id) => {
  const { rows } = await query(
    "SELECT * FROM devices WHERE id = $1",
    [String(id)]
  );
  return rows[0] ? buildDeviceFromRow(rows[0]) : null;
};

const getSimilarDevices = async (device, limit) => {
  const { sql, params } = buildSimilarDevicesQuery(device, limit);
  const { rows } = await query(sql, params);
  return rows
    .map((row) => {
      const deviceRow = { ...row };
      delete deviceRow.match_score;
      return buildDeviceFromRow(deviceRow);
    })
    .filter((item) => item !== null);
};

const getDevicesByIds = async (ids) => {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const { rows } = await query(
    "SELECT * FROM devices WHERE id = ANY($1::text[])",
    [ids.map(String)]
  );
  return rows.map(buildDeviceFromRow).filter((device) => device !== null);
};

export { getDeviceById, getDeviceBrands, getDeviceCatalog, getDevicesByIds, getSimilarDevices };
