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
-- Table structure for table `course_pricing`
--

DROP TABLE IF EXISTS `course_pricing`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `course_pricing` (
  `id` int NOT NULL AUTO_INCREMENT,
  `course_id` int NOT NULL,
  `duration` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `price_myr` decimal(8,2) NOT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_course_duration` (`course_id`,`duration`),
  CONSTRAINT `fk_pricing_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=113 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `course_pricing`
--

LOCK TABLES `course_pricing` WRITE;
/*!40000 ALTER TABLE `course_pricing` DISABLE KEYS */;
INSERT INTO `course_pricing` VALUES (1,1,'1_month',250.00,1),(2,1,'3_months',650.00,1),(3,1,'5_months',1250.00,1),(4,1,'1_year',3000.00,1),(5,2,'1_month',250.00,1),(6,2,'3_months',650.00,1),(7,2,'5_months',1250.00,1),(8,2,'1_year',3000.00,1),(9,3,'1_month',250.00,1),(10,3,'3_months',650.00,1),(11,3,'5_months',1250.00,1),(12,3,'1_year',3000.00,1),(13,4,'1_month',250.00,1),(14,4,'3_months',650.00,1),(15,4,'5_months',1250.00,1),(16,4,'1_year',3000.00,1),(17,5,'1_month',250.00,1),(18,5,'3_months',650.00,1),(19,5,'5_months',1250.00,1),(20,5,'1_year',3000.00,1),(21,6,'1_month',250.00,1),(22,6,'3_months',650.00,1),(23,6,'5_months',1250.00,1),(24,6,'1_year',3000.00,1),(25,7,'1_month',250.00,1),(26,7,'3_months',650.00,1),(27,7,'5_months',1250.00,1),(28,7,'1_year',3000.00,1),(29,8,'1_month',250.00,1),(30,8,'3_months',650.00,1),(31,8,'5_months',1250.00,1),(32,8,'1_year',3000.00,1),(33,9,'1_month',250.00,1),(34,9,'3_months',650.00,1),(35,9,'5_months',1250.00,1),(36,9,'1_year',3000.00,1),(37,10,'1_month',250.00,1),(38,10,'3_months',650.00,1),(39,10,'5_months',1250.00,1),(40,10,'1_year',3000.00,1),(41,11,'1_month',250.00,1),(42,11,'3_months',650.00,1),(43,11,'5_months',1250.00,1),(44,11,'1_year',3000.00,1),(45,12,'1_month',250.00,1),(46,12,'3_months',650.00,1),(47,12,'5_months',1250.00,1),(48,12,'1_year',3000.00,1),(49,13,'1_month',250.00,1),(50,13,'3_months',650.00,1),(51,13,'5_months',1250.00,1),(52,13,'1_year',3000.00,1),(53,14,'1_month',250.00,1),(54,14,'3_months',650.00,1),(55,14,'5_months',1250.00,1),(56,14,'1_year',3000.00,1),(57,15,'1_month',250.00,1),(58,15,'3_months',650.00,1),(59,15,'5_months',1250.00,1),(60,15,'1_year',3000.00,1),(61,16,'1_month',250.00,1),(62,16,'3_months',650.00,1),(63,16,'5_months',1250.00,1),(64,16,'1_year',3000.00,1),(65,17,'1_month',250.00,1),(66,17,'3_months',650.00,1),(67,17,'5_months',1250.00,1),(68,17,'1_year',3000.00,1),(69,18,'1_month',250.00,1),(70,18,'3_months',650.00,1),(71,18,'5_months',1250.00,1),(72,18,'1_year',3000.00,1),(73,19,'1_month',250.00,1),(74,19,'3_months',650.00,1),(75,19,'5_months',1250.00,1),(76,19,'1_year',3000.00,1),(77,20,'1_month',250.00,1),(78,20,'3_months',650.00,1),(79,20,'5_months',1250.00,1),(80,20,'1_year',3000.00,1),(81,21,'1_month',250.00,1),(82,21,'3_months',650.00,1),(83,21,'5_months',2250.00,1),(84,21,'1_year',3000.00,1),(85,22,'1_month',250.00,1),(86,22,'3_months',650.00,1),(87,22,'5_months',2250.00,1),(88,22,'1_year',3000.00,1),(89,23,'1_month',250.00,1),(90,23,'3_months',650.00,1),(91,23,'5_months',2250.00,1),(92,23,'1_year',3000.00,1),(93,24,'1_month',250.00,1),(94,24,'3_months',650.00,1),(95,24,'5_months',2250.00,1),(96,24,'1_year',3000.00,1),(97,25,'1_month',250.00,1),(98,25,'3_months',650.00,1),(99,25,'5_months',2250.00,1),(100,25,'1_year',3000.00,1),(101,26,'1_month',250.00,1),(102,26,'3_months',650.00,1),(103,26,'5_months',2250.00,1),(104,26,'1_year',3000.00,1),(105,27,'1_month',250.00,1),(106,27,'3_months',650.00,1),(107,27,'5_months',2250.00,1),(108,27,'1_year',3000.00,1),(109,28,'1_month',250.00,1),(110,28,'3_months',650.00,1),(111,28,'5_months',2250.00,1),(112,28,'1_year',3000.00,1);
/*!40000 ALTER TABLE `course_pricing` ENABLE KEYS */;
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

-- Dump completed on 2026-07-01  8:17:34
