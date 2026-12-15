// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// 라우팅 설정
router.route('/write')
.get((req,res) =>{
    res.render('write');
})
.post(async(req,res) =>{
    //post data 가져오기
    const userid = req.session.userid;
    const {title, content} = req.body;
    if (!title || !content){
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 글 등록
    try{
        let sql = `insert into board values(NULL,'${userid}', ('${title}'), '${content}',0,now(),'')`;
        let [results] = await dbConn.query(sql);
        console.log('글 등록 성공', results);
        return res.redirect('/board/list');
    } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});
//글 목록
router.route('/list{/*page}') //선택적 파라메타로 page 받기
.get(async (req,res)=>{
     let page = req.params.page || 0; // 페이지 받기
     // 변수 설정
     let totalCount = 0; //전체 글의 수
     let pageCount = 5; //페이지 당 글의 수
     let totalPage = 0; // 전체 페이지 수
     let offset = 0;   //페이지의 시작 글 위치
      // 정렬 기준: 주소의 ?sort= 값을 세션에 기억 (없으면 기억해둔 값, 그것도 없으면 최신순)
     if (req.query.sort) req.session.sort = req.query.sort;
     let sort = req.session.sort;
     let orderBy = 'idx desc';                            // 최신순
     if (sort === 'old') orderBy = 'idx asc';             // 오래된순
     if (sort === 'hit') orderBy = 'hit desc, idx desc';  // 조회수 많은 순
    
     // db 연결
    let dbConn = require('../db/dbConnect');
    try{
        //전체 글의 수 조회
        let sql = 'select count(*) as cnt from board';
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount)
        if( page >= totalPage ) page = totalPage-1;
        if( page < 0 ) page = 0;
        offset = page * pageCount;
    } catch(err) {
        console.error('전체 글 수 조회 오류:', err);
        return res.status(400).send('전체 글 수 조회 오류');
    }

    //페이지 글 목록 조회
    try{
        let sql = `select idx, userid, reg_data, title, hit from board order by ${orderBy} limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage, name: req.session.name, loginUser: req.session.userid});
    }
    catch(err) {
        console.error(`${page} 페이지 글 목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
    });
    //글 보기 페이지
    router.route('/view/:idx')
    .get(async (req, res) =>{
        let idx = req.params.idx;
        let page = Number(req.query.page) || 0;
        //db 연결
        let dbConn = require('../db/dbConnect');
        
        function n12br(str){
            if(typeof str !== 'string' ) return str;
            return str.replace(/\n/g, '<br>');
        }

        try{
            let sql = `select * from board where idx = ${idx}`;
            let [rows] = await dbConn.query(sql);
            if(rows.length == 0) return res.status(400).send('글이 존재하지 않습니다.');
            // 조회수 증가 (글 작성자 본인이 볼 때는 증가하지 않음)
            if (rows[0].userid !== req.session.userid) {
                await dbConn.query('update board set hit = hit + 1 where idx = ?', [idx]);
                rows[0].hit = rows[0].hit + 1;
            }
            //줄바꿈 처리
            rows[0].content = n12br(rows[0].content);
            return res.render('view', { row: rows[0], page: page, loginUser: req.session.userid });
        }catch(err) {
            console.error(`${idx} 글 번호 조회 오류:`, err);
            return res.status(400).send('글 조회 오류');
        }
    });
    // 글 수정
    router.route('/edit/:idx')
    .get(async (req, res)=>{
        let idx = req.params.idx;
        //db 연결
        let dbConn = require('../db/dbConnect');
        
        try{
            let sql = `select * from board where idx = ${idx}`;
            let [rows] = await dbConn.query(sql);
            if(rows.length == 0) return res.status(400).send('글이 존재하지 않습니다.');
            if (rows[0].userid !== req.session.userid) return res.redirect(`/board/view/${idx}`);
            return res.render('edit', { row: rows[0] });
        }catch(err) {
            console.error(`${idx} 글 번호 조회 오류:`, err);
            return res.status(400).send('글 수정 오류');
        }
})
.post(async (req, res)=>{
    // 글 번호 파라메타
    let idx = req.params.idx;
    //post data 가져오기
    const {title, content} = req.body;
    if (!title || !content){
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 글 수정
    try{
        let sql = 'update board set title=?, content=? where idx=? and userid=?';
        let [results] = await dbConn.query(sql, [title, content, idx, req.session.userid]);
        if (results.affectedRows == 0) return res.redirect(`/board/view/${idx}`);  // 남의 글이면 수정되지 않음
        console.log('글 수정 성공', results);
        return res.redirect('/board/list');
    } catch(err) {
        console.error('업데이트 쿼리 실행 오류:', err);
        return res.render('edit_res', { error: true});
    }
});
//글 사ㄱ제
router.route('/del/:idx')
.get(async (req, res)=>{
    let idx = req.params.idx;
    let dbConn = require('../db/dbConnect');
    let [rows] = await dbConn.query('select userid from board where idx = ?', [idx]);
    if (rows.length == 0 || rows[0].userid !== req.session.userid) return res.redirect(`/board/view/${idx}`);
    return res.render('del');
})
.post(async (req, res)=>{
    let idx = req.params.idx;

    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 글 삭제
    try{
        let sql = 'delete from board where idx=? and userid=?';
        let [results] = await dbConn.query(sql, [idx, req.session.userid]);
        if (results.affectedRows == 0) return res.redirect(`/board/view/${idx}`);  // 남의 글이면 삭제되지 않음
        return res.redirect('/board/list');
    } catch(err) {
        console.error('업데이트 쿼리 실행 오류:', err);
        return res.render('del_res', { error: true});
    }
})
module.exports = router;