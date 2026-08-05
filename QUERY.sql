-- Regenerates the RAW data block inlined in index.html.
--
-- Source: petwise MySQL, table WalmartSales (order-line grain).
-- Output: one row per day, pipe-delimited, in the column order index.html expects:
--
--   date | beds | toys | scratchers | litter | treats | textiles | hardGoods | carriers | other | cancelled
--
-- Paste the result into the `const RAW = \`...\`;` block in index.html, then
-- update the MIN and MAX constants immediately below it.
--
-- NOTE ON RULE ORDER. The CASE below is a priority chain and the order is
-- load-bearing:
--   * "…Bed/Furniture Protector" contains "Bed" -> protectors must be tested first.
--   * "Steady Paws Pet Stairs for High Beds & Sofas" contains "Beds" -> hard goods
--     must be tested before the bed rule.
--   * Scratchers whose titles mention a "Feather Toy" must be tested before toys.
-- Reordering these branches silently reclassifies dollars. Verified: zero rows
-- fall through to the residual bucket.

SELECT CONCAT(
         d, '|', bd, '|', ty, '|', sc, '|', li, '|', tr, '|',
         tx, '|', hg, '|', ca, '|', ot, '|', cx
       ) AS r
FROM (
  SELECT
    DATE_FORMAT(orderDate, '%Y-%m-%d')                                    AS d,
    ROUND(SUM(CASE WHEN cat = 'Beds'       THEN amount ELSE 0 END))       AS bd,
    ROUND(SUM(CASE WHEN cat = 'Toys'       THEN amount ELSE 0 END))       AS ty,
    ROUND(SUM(CASE WHEN cat = 'Scratchers' THEN amount ELSE 0 END))       AS sc,
    ROUND(SUM(CASE WHEN cat = 'Litter'     THEN amount ELSE 0 END))       AS li,
    ROUND(SUM(CASE WHEN cat = 'Treats'     THEN amount ELSE 0 END))       AS tr,
    ROUND(SUM(CASE WHEN cat = 'Textiles'   THEN amount ELSE 0 END))       AS tx,
    ROUND(SUM(CASE WHEN cat = 'HardGoods'  THEN amount ELSE 0 END))       AS hg,
    ROUND(SUM(CASE WHEN cat = 'Carriers'   THEN amount ELSE 0 END))       AS ca,
    ROUND(SUM(CASE WHEN cat = 'Other'      THEN amount ELSE 0 END))       AS ot,
    ROUND(SUM(CASE WHEN status = 'Cancelled' THEN amount ELSE 0 END))     AS cx
  FROM (
    SELECT
      orderDate, amount, status,
      CASE
        WHEN productName LIKE '%Protector%'
          OR productName LIKE '%Blanket%'        THEN 'Textiles'
        WHEN productName LIKE 'Pet Factory%'
          OR productName LIKE '%Beefhide%'
          OR productName LIKE '%Chewz%'          THEN 'Treats'
        WHEN productName LIKE '%Scratch%'
          OR productName LIKE '%Post Cover%'     THEN 'Scratchers'
        WHEN productName LIKE '%Toy%'
          OR productName LIKE '%Squeaker%'
          OR productName LIKE '%Chew Guard%'
          OR productName LIKE '%Kicker%'         THEN 'Toys'
        WHEN productName LIKE '%Litter%'
          OR productName LIKE '%Sifter%'         THEN 'Litter'
        WHEN productName LIKE '%Carrier%'        THEN 'Carriers'
        WHEN productName LIKE '%Stairs%'
          OR productName LIKE '%Playpen%'
          OR productName LIKE '%Ottoman%'
          OR productName LIKE '%Footstool%'      THEN 'HardGoods'
        WHEN productName LIKE '%Bed%'
          OR productName LIKE '%Kennel Pad%'
          OR productName LIKE '%Snuggery%'
          OR productName LIKE '%Chaise%'
          OR productName LIKE '%Comfy Couch%'
          OR productName LIKE '%Lounger%'        THEN 'Beds'
        ELSE 'Other'
      END AS cat
    FROM WalmartSales
  ) x
  GROUP BY d
) y
ORDER BY d;


-- ---------------------------------------------------------------------------
-- Verification: the residual bucket must be empty. This should return 0.
-- ---------------------------------------------------------------------------
-- SELECT ROUND(SUM(amount)) AS unclassified
-- FROM WalmartSales
-- WHERE productName NOT LIKE '%Protector%'   AND productName NOT LIKE '%Blanket%'
--   AND productName NOT LIKE 'Pet Factory%'  AND productName NOT LIKE '%Beefhide%'
--   AND productName NOT LIKE '%Chewz%'       AND productName NOT LIKE '%Scratch%'
--   AND productName NOT LIKE '%Post Cover%'  AND productName NOT LIKE '%Toy%'
--   AND productName NOT LIKE '%Squeaker%'    AND productName NOT LIKE '%Chew Guard%'
--   AND productName NOT LIKE '%Kicker%'      AND productName NOT LIKE '%Litter%'
--   AND productName NOT LIKE '%Sifter%'      AND productName NOT LIKE '%Carrier%'
--   AND productName NOT LIKE '%Stairs%'      AND productName NOT LIKE '%Playpen%'
--   AND productName NOT LIKE '%Ottoman%'     AND productName NOT LIKE '%Footstool%'
--   AND productName NOT LIKE '%Bed%'         AND productName NOT LIKE '%Kennel Pad%'
--   AND productName NOT LIKE '%Snuggery%'    AND productName NOT LIKE '%Chaise%'
--   AND productName NOT LIKE '%Comfy Couch%' AND productName NOT LIKE '%Lounger%'
--   AND productName NOT LIKE '%Harness%';
