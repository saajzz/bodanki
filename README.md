 Setting Up Bodanki on a New PC

 Database Setup (PostgreSQL)

1. Install PostgreSQL  
   Download and install from https://www.postgresql.org/download/windows/  
   Remember the password you set during installation.

2. Open Command Prompt as Administrator  
   Press Windows + R, type cmd, then press Ctrl + Shift + Enter.

3. Create a new database  
   "C:\Program Files\PostgreSQL\17\bin\createdb.exe" -U postgres bodanki

4. Import the backup  
   Run this command in the folder where bodanki_backup.sql is located:
   "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres bodanki < bodanki_backup.sql


 Backend Setup (Node.js)

1. Install Node.js  
   Download the LTS version from https://nodejs.org/

2. Copy Project Files  
   Copy your entire Bodanki-App folder to the new PC.

3. Open Command Prompt and navigate to the Backend folder  
   cd C:\Users\saaji\Downloads\Bodanki-App\Backend

4. Install dependencies  
   npm install

5. Start the server  
   node server.js


 Notes

- Replace "17" with your actual PostgreSQL version number.  
- Enter your PostgreSQL password when prompted.  
- Ensure all frontend files are copied to the new PC.  
- Maintain the same folder structure as your original setup.