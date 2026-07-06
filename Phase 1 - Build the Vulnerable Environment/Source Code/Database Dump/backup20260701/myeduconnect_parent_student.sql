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
-- Table structure for table `parent_student`
--

DROP TABLE IF EXISTS `parent_student`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `parent_student` (
  `id` int NOT NULL AUTO_INCREMENT,
  `parent_id` int NOT NULL,
  `student_id` int NOT NULL,
  `relationship` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `parent_id` (`parent_id`,`student_id`),
  KEY `student_id` (`student_id`),
  CONSTRAINT `parent_student_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`),
  CONSTRAINT `parent_student_ibfk_2` FOREIGN KEY (`parent_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=220 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `parent_student`
--

LOCK TABLES `parent_student` WRITE;
/*!40000 ALTER TABLE `parent_student` DISABLE KEYS */;
INSERT INTO `parent_student` VALUES (1,23,67,'Father'),(2,24,386,'Father'),(3,26,346,'Guardian'),(4,27,203,'Father'),(5,28,307,'Mother'),(6,28,361,'Guardian'),(7,29,144,'Father'),(8,33,377,'Father'),(9,33,77,'Guardian'),(10,37,280,'Guardian'),(11,37,290,'Guardian'),(12,41,268,'Guardian'),(13,46,256,'Father'),(14,49,186,'Guardian'),(15,50,410,'Guardian'),(16,50,506,'Mother'),(17,52,321,'Mother'),(18,52,446,'Father'),(19,56,93,'Guardian'),(20,58,89,'Father'),(21,58,72,'Mother'),(22,61,519,'Guardian'),(23,62,162,'Father'),(24,64,387,'Mother'),(25,65,191,'Guardian'),(26,65,74,'Mother'),(27,66,340,'Mother'),(28,66,492,'Mother'),(29,76,353,'Guardian'),(30,78,54,'Mother'),(31,78,181,'Mother'),(32,85,478,'Father'),(33,85,140,'Mother'),(34,86,189,'Mother'),(35,86,325,'Father'),(36,91,284,'Mother'),(37,101,447,'Mother'),(38,104,150,'Father'),(39,105,512,'Mother'),(40,108,481,'Father'),(41,108,107,'Father'),(42,109,265,'Guardian'),(43,113,381,'Father'),(44,113,124,'Father'),(45,114,32,'Guardian'),(46,117,479,'Mother'),(47,118,385,'Father'),(48,119,485,'Mother'),(49,120,79,'Mother'),(50,120,420,'Guardian'),(51,121,160,'Father'),(52,122,262,'Mother'),(53,123,98,'Father'),(54,123,441,'Guardian'),(55,129,288,'Mother'),(56,129,36,'Mother'),(57,137,461,'Guardian'),(58,138,500,'Mother'),(59,138,366,'Mother'),(60,146,142,'Father'),(61,151,45,'Father'),(62,151,360,'Mother'),(63,154,200,'Father'),(64,161,173,'Mother'),(65,161,488,'Mother'),(66,163,505,'Guardian'),(67,164,90,'Mother'),(68,168,383,'Father'),(69,170,228,'Guardian'),(70,182,477,'Guardian'),(71,194,388,'Guardian'),(72,197,503,'Mother'),(73,198,415,'Mother'),(74,199,135,'Mother'),(75,209,193,'Guardian'),(76,210,185,'Father'),(77,210,196,'Father'),(78,212,148,'Guardian'),(79,218,389,'Mother'),(80,218,507,'Mother'),(81,221,242,'Mother'),(82,224,335,'Guardian'),(83,224,454,'Mother'),(84,225,390,'Guardian'),(85,225,339,'Father'),(86,234,177,'Father'),(87,236,131,'Guardian'),(88,236,296,'Guardian'),(89,237,440,'Mother'),(90,241,520,'Father'),(91,244,304,'Guardian'),(92,247,391,'Guardian'),(93,247,112,'Mother'),(94,249,31,'Guardian'),(95,249,223,'Father'),(96,250,97,'Guardian'),(97,252,95,'Guardian'),(98,258,319,'Father'),(99,260,275,'Mother'),(100,266,80,'Guardian'),(101,266,286,'Father'),(102,271,402,'Mother'),(103,271,499,'Guardian'),(104,272,153,'Father'),(105,276,406,'Mother'),(106,276,81,'Mother'),(107,278,424,'Mother'),(108,278,444,'Mother'),(109,279,243,'Guardian'),(110,282,349,'Mother'),(111,287,403,'Mother'),(112,292,320,'Father'),(113,292,34,'Father'),(114,294,471,'Guardian'),(115,298,517,'Mother'),(116,299,166,'Father'),(117,300,38,'Father'),(118,301,143,'Mother'),(119,302,342,'Father'),(120,302,254,'Mother'),(121,305,22,'Mother'),(122,308,508,'Guardian'),(123,310,47,'Guardian'),(124,317,152,'Father'),(125,322,255,'Mother'),(126,322,295,'Mother'),(127,326,330,'Guardian'),(128,328,183,'Father'),(129,329,323,'Mother'),(130,337,409,'Father'),(131,341,404,'Mother'),(132,343,445,'Father'),(133,343,127,'Mother'),(134,345,110,'Mother'),(135,347,269,'Guardian'),(136,348,125,'Father'),(137,352,92,'Guardian'),(138,352,362,'Father'),(139,354,229,'Father'),(140,357,59,'Mother'),(141,357,39,'Mother'),(142,363,521,'Mother'),(143,363,190,'Father'),(144,364,463,'Mother'),(145,365,375,'Guardian'),(146,372,344,'Mother'),(147,373,494,'Mother'),(148,373,245,'Guardian'),(149,374,439,'Father'),(150,374,68,'Guardian'),(151,382,180,'Mother'),(152,384,318,'Mother'),(153,384,100,'Father'),(154,394,475,'Guardian'),(155,395,379,'Father'),(156,398,453,'Guardian'),(157,398,324,'Guardian'),(158,399,88,'Guardian'),(159,399,423,'Mother'),(160,405,57,'Father'),(161,405,263,'Mother'),(162,407,277,'Mother'),(163,407,96,'Father'),(164,411,437,'Mother'),(165,411,42,'Father'),(166,412,201,'Mother'),(167,412,289,'Guardian'),(168,414,207,'Father'),(169,419,208,'Father'),(170,419,397,'Father'),(171,426,211,'Guardian'),(172,427,416,'Father'),(173,427,134,'Father'),(174,428,219,'Father'),(175,428,380,'Mother'),(176,429,169,'Mother'),(177,429,293,'Mother'),(178,430,167,'Guardian'),(179,430,368,'Father'),(180,431,270,'Mother'),(181,432,370,'Guardian'),(182,433,116,'Father'),(183,434,251,'Father'),(184,436,359,'Father'),(185,436,257,'Guardian'),(186,443,393,'Guardian'),(187,443,496,'Father'),(188,452,396,'Mother'),(189,452,267,'Guardian'),(190,457,71,'Mother'),(191,459,30,'Mother'),(192,459,261,'Mother'),(193,465,309,'Father'),(194,465,227,'Mother'),(195,466,435,'Father'),(196,474,215,'Mother'),(197,476,248,'Mother'),(198,476,297,'Father'),(199,482,103,'Father'),(200,486,139,'Father'),(201,487,159,'Father'),(202,487,351,'Mother'),(203,489,473,'Mother'),(204,490,356,'Father'),(205,490,462,'Father'),(206,498,336,'Mother'),(207,501,156,'Father'),(208,502,60,'Guardian'),(209,504,413,'Mother'),(210,509,217,'Mother'),(211,513,220,'Mother'),(212,514,178,'Mother'),(213,514,84,'Mother'),(214,515,206,'Mother'),(215,516,314,'Father'),(216,516,51,'Mother'),(217,524,523,'Mother'),(219,535,534,'Father');
/*!40000 ALTER TABLE `parent_student` ENABLE KEYS */;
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

-- Dump completed on 2026-07-01  8:17:23
