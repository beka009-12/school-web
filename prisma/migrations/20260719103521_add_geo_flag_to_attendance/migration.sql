-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "geoLat" DOUBLE PRECISION,
ADD COLUMN     "geoLng" DOUBLE PRECISION,
ADD COLUMN     "geoAccuracyM" INTEGER,
ADD COLUMN     "geoDistanceM" INTEGER,
ADD COLUMN     "geoStatus" TEXT;
