FROM eclipse-temurin:21-jdk-alpine AS build

WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -DskipTests dependency:go-offline

COPY src src
RUN ./mvnw -B -DskipTests package

FROM eclipse-temurin:21-jre-alpine

WORKDIR /app
RUN addgroup -S cravechat && adduser -S -G cravechat cravechat
COPY --from=build /app/target/*.jar app.jar
USER cravechat
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
