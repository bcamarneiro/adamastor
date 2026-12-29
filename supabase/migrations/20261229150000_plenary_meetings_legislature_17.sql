-- 20 reuniões plenárias de 30/09 a 18/12/2025 ficaram gravadas como XVI legislatura, o valor
-- por omissão da coluna quando entraram. São da XVII, que começou a 3 de Junho de 2025, e por
-- isso ficavam fora das presenças publicadas.
-- Desfazer: SET legislature = 16 WHERE meeting_date BETWEEN '2025-09-30' AND '2025-12-18',
-- e depois SELECT recalculate_all_stats();
UPDATE plenary_meetings
SET legislature = 17
WHERE legislature = 16
  AND meeting_date >= '2025-06-03';

SELECT recalculate_all_stats();
