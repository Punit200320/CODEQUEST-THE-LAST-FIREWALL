# CodeQuest backend — production image (Render / any Docker host)
FROM eclipse-temurin:21-jre

WORKDIR /app

# Expect the fat jar from `mvn -DskipTests package`.
COPY target/*.jar app.jar

EXPOSE 8080

ENV JAVA_OPTS=""

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
