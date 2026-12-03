// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
//라우터 설정
router.route('/reg')
.get((req,res)=>{
    res.render('register')
})
.post(async(req,res)=>{
    //post data 열기
    const{userid, passwd, name, email} = req.body;
    if( !userid || !passwd || !name || !email ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect'); 
    // 아이디 중복 여부 확인
    try{
        let sql = `select * from user where userid='${userid}'`;
        let [rows] = await dbConn.query(sql)
        if( rows.length > 0) {
            console.error('중복 아이디');
            return res.render('register_res', {error: true, msg: '이미 사용중인 아이디 입니다.'});
        }
    } catch(err) {
        console.error('select 쿼리 실행 오류 발생:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
    // 사용자 추가
    try{
        let sql = `insert into user (userid, passwd, name, email, regdate)
           values (?, SHA2(?, 256), ?, ?, now())`;

        let [results] = await dbConn.query(sql, [userid, passwd, name, email]);
        console.log('사용자 등록 성공:', results);
        return res.render('register_res', {error:false, name:name});
    } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

//라우터 설정
router.route('/login')
.get((req,res)=>{
    res.render('login');
})
.post(async(req,res)=>{

});
    
module.exports = router;