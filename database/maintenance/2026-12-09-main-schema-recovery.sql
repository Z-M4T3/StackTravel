-- Recovery for the newer StackTravel schema only. See README.md before running.
-- Run via the MariaDB CLI (no --force). DDL implicitly commits.
DELIMITER //
BEGIN NOT ATOMIC
    DECLARE db_name VARCHAR(64) DEFAULT DATABASE();
    DECLARE old_category INT;
    DECLARE new_category INT;
    DECLARE duration_type VARCHAR(255);
    DECLARE start_type VARCHAR(255);
    DECLARE end_type VARCHAR(255);

    IF db_name IS NULL OR COALESCE(@stacktravel_confirm_recovery, 0) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Select the new-schema database and explicitly opt in to recovery.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS
                   WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'trips' AND COLUMN_NAME = 'public_key')
       OR NOT EXISTS (SELECT 1 FROM information_schema.TABLES
                      WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'user_trips')
       OR EXISTS (SELECT 1 FROM information_schema.COLUMNS
                  WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'trips'
                    AND COLUMN_NAME IN ('user_id', 'card_id', 'indx')) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected newer StackTravel trip schema; no changes made.';
    END IF;

    SELECT COUNT(*) INTO old_category FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'categories' AND TABLE_TYPE = 'BASE TABLE';
    SELECT COUNT(*) INTO new_category FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'category' AND TABLE_TYPE = 'BASE TABLE';
    SET duration_type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS
                         WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'cards' AND COLUMN_NAME = 'duration'
                           AND IS_NULLABLE = 'YES');
    SET start_type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS
                      WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'trips' AND COLUMN_NAME = 'start_date'
                        AND IS_NULLABLE = 'NO');
    SET end_type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'trips' AND COLUMN_NAME = 'end_date'
                      AND IS_NULLABLE = 'NO');
    IF old_category + new_category <> 1
       OR COALESCE(duration_type, '') NOT REGEXP '^(int([(][0-9]+[)])?|varchar[(]255[)])$'
       OR COALESCE(start_type, '') NOT IN ('date', 'datetime(6)')
       OR COALESCE(end_type, '') NOT IN ('date', 'datetime(6)') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unexpected StackTravel column types or category tables; no changes made.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
                   WHERE CONSTRAINT_SCHEMA = db_name AND TABLE_NAME = 'cards'
                     AND COLUMN_NAME = 'category' AND REFERENCED_TABLE_SCHEMA = db_name
                     AND REFERENCED_TABLE_NAME = IF(old_category = 1, 'categories', 'category')
                     AND REFERENCED_COLUMN_NAME = 'name') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expected cards-to-category foreign key not found; no changes made.';
    END IF;

    IF duration_type <> 'varchar(255)' THEN
        ALTER TABLE cards MODIFY COLUMN duration VARCHAR(255) NULL DEFAULT NULL;
    END IF;
    IF old_category = 1 THEN
        RENAME TABLE categories TO category;
    END IF;
    IF start_type = 'date' THEN
        ALTER TABLE trips MODIFY COLUMN start_date DATETIME(6) NOT NULL;
    END IF;
    IF end_type = 'date' THEN
        ALTER TABLE trips MODIFY COLUMN end_date DATETIME(6) NOT NULL;
    END IF;
END//
DELIMITER ;
