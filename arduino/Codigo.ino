// Sensor Entrada (Sensor 1)
const int trigPin1 = 5;
const int echoPin1 = 6;

// Sensor Saída (Sensor 2)
const int trigPin2 = 8;
const int echoPin2 = 9;

// LEDs
const int ledPin1 = 3;
const int ledPin2 = 4;

// Buzzer
const int buzzer = 10;


// Controle de sequência
int estado = 0;

// Controle de pausa para troca de ambiente
bool pausaSolicitada = false;
bool monitoramentoPausado = false;

String identificadorPausa = "";
String identificadorRetomada = "";

// 0 = aguardando passagem
// 1 = sensor 1 detectou primeiro
// 2 = sensor 2 detectou primeiro
// 3 = aguardando liberação dos sensores

// Tempo limite para completar a passagem
unsigned long tempoEstado = 0;
const unsigned long timeout = 3000; // 3 segundos

void setup() {
  Serial.begin(9600);

  pinMode(trigPin1, OUTPUT);
  pinMode(echoPin1, INPUT);

  pinMode(trigPin2, OUTPUT);
  pinMode(echoPin2, INPUT);

  pinMode(ledPin1, OUTPUT);
  pinMode(ledPin2, OUTPUT);

  pinMode(buzzer, OUTPUT);

  // Informa ao backend que o Arduino está pronto
  Serial.println("ARDUINO_READY");
}


// Função para medir a distância

float medirDistancia(int trigPin, int echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);

  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  // Aguarda o eco por no máximo 30 milissegundos.
  unsigned long duracao = pulseIn(
    echoPin,
    HIGH,
    30000UL
  );

  // Se não houve resposta, a leitura é inválida.
  if (duracao == 0) {
    return NAN;
  }

  return (duracao * 0.0343) / 2;
}


void loop() {
  // Recebe comandos enviados pelo backend
  if (Serial.available() > 0) {
    String comando = Serial.readStringUntil('\n');
    comando.trim();

  if (comando == "BUZZER_ON") {
    tone(buzzer, 1000);
    Serial.println("Buzzer ligado pelo backend");
  }
  else if (comando == "BUZZER_OFF") {
    noTone(buzzer);
    Serial.println("Buzzer desligado pelo backend");
  }

  
  if (comando.startsWith("PAUSE_REQUEST:")) {
    String novoIdentificador = comando.substring(14);
    novoIdentificador.trim();

    if (novoIdentificador.length() > 0) {
      if (monitoramentoPausado) {
        // Já está pausado: confirma sem alterar o estado.
        Serial.println("PAUSED_ACK:" + novoIdentificador);
      } else if (pausaSolicitada) {
        // Uma pausa anterior ainda está sendo processada.
        Serial.println("PAUSE_REJECTED:" + novoIdentificador);
      } else {
        identificadorPausa = novoIdentificador;
        pausaSolicitada = true;
        Serial.println("Pausa solicitada");
      }
    }
  }

  if (comando.startsWith("RESUME:")) {
    identificadorRetomada = comando.substring(7);
    identificadorRetomada.trim();

    if (identificadorRetomada.length() > 0) {

      // Só retoma quando a pausa já foi confirmada.
      // Não interrompe uma passagem em andamento.
      if (monitoramentoPausado) {
        pausaSolicitada = false;
        monitoramentoPausado = false;
        estado = 0;
        tempoEstado = 0;

        Serial.println(
          "RESUMED_ACK:" + identificadorRetomada
        );
      } else {
        Serial.println(
          "RESUME_REJECTED:" + identificadorRetomada
        );
      }
    }
  }

else if (comando.startsWith("STATUS_REQUEST:")) {
  String identificador = comando.substring(15);
  identificador.trim();

  if (identificador.length() > 0) {
    String situacao;

    if (monitoramentoPausado) {
      situacao = "PAUSED";
    }
    else if (pausaSolicitada) {
      situacao = "PENDING";
    }
    else if (estado != 0) {
      situacao = "ACTIVE_BUSY";
    }
    else {
      situacao = "ACTIVE_IDLE";
    }

    Serial.println(
      "STATUS_RESPONSE:" + identificador + ":" + situacao
    );
  }
}


}
  float distancia1 = medirDistancia(trigPin1, echoPin1);
  float distancia2 = medirDistancia(trigPin2, echoPin2);

  // Reinicia uma passagem incompleta somente quando
  // o tempo acabar e os dois sensores estiverem livres.
  if ((estado == 1 || estado == 2) &&
      millis() - tempoEstado >= timeout &&
      distancia1 >= 20 &&
      distancia2 >= 20) {
    estado = 0;
  }

  // Libera o estado após a passagem terminar.
  if (estado == 3 &&
      distancia1 >= 20 && distancia2 >= 20) {
    estado = 0;
  }

  // Confirma a pausa somente quando não houver passagem
  // em andamento e ambos os sensores estiverem livres.
  if (pausaSolicitada && !monitoramentoPausado &&
      estado == 0 &&
      distancia1 >= 20 && distancia2 >= 20) {
    monitoramentoPausado = true;
    Serial.println("PAUSED_ACK:" + identificadorPausa);
  }

  // LEDs continuam indicando os sensores.
  digitalWrite(ledPin1, distancia1 < 20);
  digitalWrite(ledPin2, distancia2 < 20);

  
  // Enquanto pausado, não registra novas passagens.
  if (monitoramentoPausado) {
    delay(100);
    return;
  }

  
  if (pausaSolicitada && estado == 0) {
    delay(100);
    return;
  }

  // Sensor 1 detectou primeiro
  if (estado == 0 && distancia1 < 20) {

    estado = 1;
    tempoEstado = millis();

    Serial.println("Sensor 1 ativado");
  }

  // Sensor 2 detectou primeiro
  else if (estado == 0 && distancia2 < 20) {
    estado = 2;
    tempoEstado = millis();

    Serial.println("Sensor 2 ativado");
  }

  // Entrada confirmada (S1 -> S2)
  else if (estado == 1 && distancia2 < 20) {
  // Informa ao backend que houve uma entrada
  Serial.println("ENTRADA");

  estado = 3;

  delay(1000);
  }

  // Saída confirmada (S2 -> S1)
  else if (estado == 2 && distancia1 < 20) {
  // Informa ao backend que houve uma saída
  Serial.println("SAIDA");

  estado = 3;

  delay(1000);
  }

  delay(100);
}
