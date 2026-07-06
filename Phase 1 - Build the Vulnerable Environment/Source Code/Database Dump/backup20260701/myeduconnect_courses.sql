-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: myeduconnect
-- ------------------------------------------------------
-- Server version	9.7.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
SET @MYSQLDUMP_TEMP_LOG_BIN = @@SESSION.SQL_LOG_BIN;
SET @@SESSION.SQL_LOG_BIN= 0;

--
-- GTID state at the beginning of the backup 
--

SET @@GLOBAL.GTID_PURGED=/*!80000 '+'*/ '67fb4db3-6378-11f1-a1e2-e454e898da7a:1-151,
87674d94-569e-11f1-9387-00059a3c7a00:1-1942';

--
-- Table structure for table `courses`
--

DROP TABLE IF EXISTS `courses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `courses` (
  `id` int NOT NULL AUTO_INCREMENT,
  `course_code` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `course_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `preview_description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `is_published` tinyint(1) DEFAULT '1',
  `is_free` tinyint(1) DEFAULT '0',
  `teacher_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `course_code` (`course_code`),
  KEY `teacher_id` (`teacher_id`),
  CONSTRAINT `courses_ibfk_1` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `courses`
--

LOCK TABLES `courses` WRITE;
/*!40000 ALTER TABLE `courses` DISABLE KEYS */;
INSERT INTO `courses` VALUES (1,'BM-P-101','Bahasa Melayu Darjah 1 - 3',NULL,NULL,1,0,6,'2026-06-07 14:10:47'),(2,'BM-P-201','Bahasa Melayu Darjah 4 - 6',NULL,NULL,1,0,6,'2026-06-07 14:10:56'),(3,'BM-S-101','Bahasa Melayu Tingkatan 1 - 3',NULL,NULL,1,0,11,'2026-06-07 14:11:09'),(4,'BM-S-201','Bahasa Melayu Tingkatan 4 - 5',NULL,NULL,1,0,11,'2026-06-07 14:11:17'),(5,'BI-P-101','English Language Standard 1 - 3',NULL,NULL,1,0,7,'2026-06-07 14:11:35'),(6,'BI-P-201','English Language Standard 4 - 6',NULL,NULL,1,0,7,'2026-06-07 14:11:43'),(7,'BI-S-101','English Language Form  1 - 3',NULL,NULL,1,0,12,'2026-06-07 14:11:51'),(8,'BI-S-201','English Language Form 4 - 5',NULL,NULL,1,0,12,'2026-06-07 14:12:00'),(9,'MT-P-101','Mathematics Standard 1 - 3',NULL,NULL,1,0,8,'2026-06-07 14:12:09'),(10,'MT-P-201','Mathematics Standard 4 - 6',NULL,NULL,1,0,8,'2026-06-07 14:12:18'),(11,'MT-S-101','Mathematics Form  1 - 3',NULL,NULL,1,0,13,'2026-06-07 14:12:30'),(12,'MT-S-201','Mathematics Form 4 - 5',NULL,NULL,1,0,13,'2026-06-07 14:12:38'),(13,'SC-P-101','Science Standard 1 - 3',NULL,NULL,1,0,9,'2026-06-07 14:12:49'),(14,'SC-P-201','Science Standard 4 - 6',NULL,NULL,1,0,9,'2026-06-07 14:12:57'),(15,'SC-S-101','Science Form  1 - 3',NULL,NULL,1,0,14,'2026-06-07 14:15:11'),(16,'SC-S-201','Science Form 4 - 5',NULL,NULL,1,0,14,'2026-06-07 14:21:01'),(17,'SJ-P-201','Sejarah Darjah 4 - 6',NULL,NULL,1,0,16,'2026-06-07 14:21:01'),(18,'SJ-S-101','Sejarah Tingkatan 1 - 3',NULL,NULL,1,0,16,'2026-06-07 14:21:01'),(19,'SJ-S-201','Sejarah Tingkatan 4 - 5',NULL,NULL,1,0,16,'2026-06-07 14:21:01'),(20,'GEO-P-201','Geografi Darjah 4 - 6',NULL,NULL,1,0,15,'2026-06-07 14:21:01'),(21,'GEO-S-101','Geografi Tingkatan 1 - 3',NULL,NULL,1,0,15,'2026-06-07 14:21:01'),(22,'GEO-S-201','Geografi Tingkatan 4 - 5',NULL,NULL,1,0,15,'2026-06-07 14:21:01'),(23,'BIO-S-201','Biology Form 4 - 5',NULL,NULL,1,0,17,'2026-06-07 14:21:01'),(24,'PHY-S-201','Physics Form 4 - 5',NULL,NULL,1,0,18,'2026-06-07 14:21:01'),(25,'CHE-S-201','Chemistry Form 4 - 5',NULL,NULL,1,0,10,'2026-06-07 14:21:01'),(26,'PA-S-201','Prinsip Perakaunan Tingkatan 4 - 5',NULL,NULL,1,0,19,'2026-06-07 14:21:01'),(27,'PD-S-201','Perdagangan Tingkatan 4 - 5',NULL,NULL,1,0,20,'2026-06-07 14:21:01'),(28,'SE-S-201','Seni Tingkatan 4 - 5',NULL,NULL,1,0,21,'2026-06-07 14:21:01');
/*!40000 ALTER TABLE `courses` ENABLE KEYS */;
UNLOCK TABLES;
SET @@SESSION.SQL_LOG_BIN = @MYSQLDUMP_TEMP_LOG_BIN;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-07-01  8:17:12
